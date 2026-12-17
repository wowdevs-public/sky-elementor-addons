import React, { useState, useEffect } from 'react';
import { __ } from "@wordpress/i18n";
import axios from 'axios';
import Swal from 'sweetalert2';

import PageHeader from './includes/PageHeader';
import Icon from "./includes/Icons";

const ICON_MAP = {
    'envelope': "envelope",
    'map-location-dot': "mapLocationDot",
    'mailchimp': "mailchimp",
    'instagram': "instagram",
    'facebook': "facebook",
    'robot': "robot",
};

const post = (body) =>
    fetch(window.ajaxurl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: new URLSearchParams(body).toString(),
    }).then((r) => r.json());

const Toast = Swal.mixin({
    toast: true,
    position: 'bottom-end',
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
});

const Api = () => {
    const [groups, setGroups] = useState([]);
    const [formData, setFormData] = useState({});
    const [showPasswords, setShowPasswords] = useState({});
    const [showAdvanced, setShowAdvanced] = useState({});
    // Repeater rows start collapsed: a handful of endpoints expanded at once buries every other
    // setting on the screen. Only a freshly added row opens by itself.
    const [openRows, setOpenRows] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const isPro = !!window.SkyAddonsConfig?.pro_init;

    const load = async () => {
        try {
            const res = await axios.post(window.ajaxurl, new URLSearchParams({
                action: 'sky_addons_get_settings',
                action_type: 'api',
                _wpnonce: SkyAddonsConfig.nonce,
            }));
            if (res?.data?.success) {
                const data = res.data.data;
                const initial = {};
                Object.values(data).forEach((group) => {
                    (group.input_box || []).forEach((field) => {
                        initial[field.name] = field.value || field.default || '';
                    });
                });
                setGroups(Object.entries(data));
                setFormData(initial);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const handleChange = (name, value) => {
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleClearGroup = (inputBox) => {
        const cleared = {};
        (inputBox || []).forEach((f) => { cleared[f.name] = ''; });
        setFormData((prev) => ({ ...prev, ...cleared }));
    };

    const togglePassword = (name) => {
        setShowPasswords((prev) => ({ ...prev, [name]: !prev[name] }));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const data = await post({
                action: 'sky_addons_set_settings',
                action_type: 'api',
                _wpnonce: SkyAddonsConfig.nonce,
                ...formData,
            });
            if (data?.success) {
                Toast.fire({ icon: 'success', title: data?.data?.title, text: data?.data?.msg });
                // Re-read so repeater rows pick up the ids the server assigned to new rows. Those
                // ids are what widgets save against, so the UI must not keep holding blank ones.
                load();
            } else {
                Swal.fire({ icon: 'error', title: data?.data?.title || __('Error', 'sky-elementor-addons'), text: data?.data?.msg });
            }
        } catch {
            Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('Request failed.', 'sky-elementor-addons') });
        } finally {
            setSaving(false);
        }
    };

    // Repeater rows travel as a JSON string in the same flat formData map every other field uses,
    // so the existing save path needs no special casing on the way out.
    const readRows = (value) => {
        if (!value) { return []; }
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const writeRows = (name, rows) => handleChange(name, rows.length ? JSON.stringify(rows) : '');

    const renderRepeater = (field, locked) => {
        const rows = readRows(formData[field.name]);
        const rowFields = field.row_fields || [];

        const updateRow = (index, key, value) => {
            const next = rows.map((row, i) => (i === index ? { ...row, [key]: value } : row));
            writeRows(field.name, next);
        };

        const removeRow = (index) => writeRows(field.name, rows.filter((_, i) => i !== index));

        const rowKey = (index) => `${field.name}-${index}`;
        const toggleRow = (index) => setOpenRows((prev) => ({ ...prev, [rowKey(index)]: !prev[rowKey(index)] }));

        // id stays empty: the server derives a readable one from the name on first save, and from
        // then on it is never regenerated, which is what makes renaming safe.
        const addRow = () => {
            const blank = { id: '' };
            rowFields.forEach((rowField) => { blank[rowField.name] = ''; });
            writeRows(field.name, rows.concat([blank]));
            setOpenRows((prev) => ({ ...prev, [rowKey(rows.length)]: true }));
        };

        // Enough to identify a row while collapsed, without showing the secret.
        const summarise = (row) => {
            const url = (row.url || '').trim();
            if (!url) { return __('Not configured', 'sky-elementor-addons'); }
            try {
                return new URL(url).host;
            } catch {
                return url;
            }
        };

        return (
            <div className="flex flex-col gap-3">
                {rows.length === 0 && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 italic">
                        {field.empty_label || __('Nothing here yet.', 'sky-elementor-addons')}
                    </p>
                )}

                {rows.map((row, index) => (
                    <div
                        key={index}
                        className="rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50/60 dark:bg-gray-700/30 overflow-hidden"
                    >
                        <div className="flex items-center gap-2 px-3 py-2">
                            <button
                                type="button"
                                onClick={() => toggleRow(index)}
                                className="flex flex-1 items-center gap-2 text-left min-w-0"
                            >
                                <Icon
                                    name="chevronDown"
                                    className={`h-3 w-3 flex-none text-gray-400 transition-transform ${openRows[rowKey(index)] ? '' : '-rotate-90'}`}
                                />
                                <span className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate">
                                    {row.label || __('Untitled endpoint', 'sky-elementor-addons')}
                                </span>
                                <span className="text-xs text-gray-400 dark:text-gray-500 truncate">
                                    {summarise(row)}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => removeRow(index)}
                                disabled={locked}
                                title={__('Remove', 'sky-elementor-addons')}
                                className="flex-none p-1 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-40"
                            >
                                <Icon name="xmark" className="h-3.5 w-3.5" />
                            </button>
                        </div>

                        <div className={`flex-col gap-2.5 px-3 pb-3 ${openRows[rowKey(index)] ? 'flex' : 'hidden'}`}>
                        {rowFields.map((rowField) => {
                            const key = `${field.name}-${index}-${rowField.name}`;
                            const isSecret = rowField.type === 'password';
                            const revealed = showPasswords[key];

                            return (
                                <div key={rowField.name} className="flex flex-col gap-1">
                                    <label className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                                        {rowField.label}
                                    </label>
                                    <div className="relative flex items-center">
                                        <input
                                            type={isSecret && !revealed ? 'password' : 'text'}
                                            value={row[rowField.name] || ''}
                                            onChange={(e) => updateRow(index, rowField.name, e.target.value)}
                                            disabled={locked}
                                            placeholder={rowField.placeholder}
                                            spellCheck={false}
                                            className="w-full rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700/50 text-gray-800 dark:text-gray-200 text-sm px-2.5 py-2 pr-9 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 transition disabled:opacity-50 placeholder-gray-400"
                                        />
                                        {isSecret && (
                                            <button
                                                type="button"
                                                onClick={() => togglePassword(key)}
                                                disabled={locked}
                                                className="absolute right-2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors disabled:opacity-40"
                                                title={revealed ? __('Hide', 'sky-elementor-addons') : __('Show', 'sky-elementor-addons')}
                                            >
                                                <Icon name={revealed ? 'eyeSlash' : 'eye'} className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                        </div>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={addRow}
                    disabled={locked}
                    className="self-start rounded-lg border border-dashed border-gray-300 dark:border-gray-600 px-3 py-2 text-xs font-medium text-gray-600 dark:text-gray-300 hover:border-violet-400 hover:text-violet-500 transition disabled:opacity-40"
                >
                    + {field.add_label || __('Add Row', 'sky-elementor-addons')}
                </button>
            </div>
        );
    };

    // `show_if` on a field: show it only while another field has one of the given values.
    const isShown = (field) => !field.show_if || field.show_if.values.includes(formData[field.show_if.field]);

    const renderField = (field, locked) => {
        const isSelect = field.type === 'select';
        const isTextarea = field.type === 'textarea';
        const isPassword = field.type === 'password';

        if (field.type === 'repeater') {
            return (
                <div key={field.name} className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">
                        {field.label}
                    </label>
                    {renderRepeater(field, locked)}
                    {field.description ? (
                        <p className="text-xs text-gray-400 dark:text-gray-500">{field.description}</p>
                    ) : null}
                </div>
            );
        }
        const isVisible = showPasswords[field.name];
        const hasValue = !!formData[field.name];
        const showEyeBtn = isPassword;
        const showClearBtn = isPassword && hasValue;
        const paddingRight = (showEyeBtn && showClearBtn) ? 'pr-16' : (showEyeBtn || showClearBtn) ? 'pr-9' : 'pr-3';
        const baseInputClass = 'w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 text-gray-800 dark:text-gray-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 transition disabled:opacity-50 disabled:cursor-not-allowed';

        return (
            <div key={field.name} className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-gray-600 dark:text-gray-400">
                    {field.label}
                </label>

                {isTextarea ? (
                    <textarea
                        rows={field.rows || 4}
                        value={formData[field.name] || ''}
                        onChange={(e) => handleChange(field.name, e.target.value)}
                        disabled={locked}
                        placeholder={field.placeholder}
                        spellCheck={false}
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        className={`${baseInputClass} font-mono leading-relaxed placeholder-gray-400 resize-y`}
                    />
                ) : isSelect ? (
                    <select
                        value={formData[field.name] ?? (field.default || '')}
                        onChange={(e) => handleChange(field.name, e.target.value)}
                        disabled={locked}
                        style={{ width: '100%', boxSizing: 'border-box' }}
                        className="rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 text-gray-800 dark:text-gray-200 text-sm px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {(field.options || []).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                ) : (
                    <div className="relative flex items-center">
                        <input
                            type={isPassword && !isVisible ? 'password' : 'text'}
                            value={formData[field.name] || ''}
                            onChange={(e) => handleChange(field.name, e.target.value)}
                            disabled={locked}
                            placeholder={field.placeholder}
                            className={`${baseInputClass} ${paddingRight} placeholder-gray-400`}
                        />
                        <div className="absolute right-2 flex items-center gap-0.5">
                            {showEyeBtn && (
                                <button
                                    type="button"
                                    onClick={() => togglePassword(field.name)}
                                    disabled={locked}
                                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors disabled:opacity-40"
                                    title={isVisible ? __('Hide', 'sky-elementor-addons') : __('Show', 'sky-elementor-addons')}
                                >
                                    <Icon
                                        name={isVisible ? "eyeSlash" : "eye"}
                                        className="h-3.5 w-3.5"
                                    />
                                </button>
                            )}
                            {showClearBtn && (
                                <button
                                    type="button"
                                    onClick={() => handleChange(field.name, '')}
                                    disabled={locked}
                                    className="p-1 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-40"
                                    title={__('Clear field', 'sky-elementor-addons')}
                                >
                                    <Icon name="xmark" className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {field.description ? (
                    <p className="text-xs text-gray-400 dark:text-gray-500">{field.description}</p>
                ) : null}
                {field.link ? (
                    <a href={field.link.url} target="_blank" rel="noopener noreferrer" className="self-start text-xs font-medium text-[#8441A4] hover:underline">
                        {field.link.label} ↗
                    </a>
                ) : null}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="mt-12 pt-6">
                <div className="sa-loading" />
            </div>
        );
    }

    return (
        <div className="mt-12 pt-6">
            <div className="mb-6 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 shadow-sm">
                <PageHeader
                    title={__('API Settings', 'sky-elementor-addons')}
                    desc={__('Configure API keys and credentials for integrated services.', 'sky-elementor-addons')}
                />

                <div className="p-6 columns-1 md:columns-3 [column-gap:1.25rem]">
                    {groups.map(([groupKey, group]) => {
                        const locked = group.feature_type === 'pro' && !isPro;
                        const icon = ICON_MAP[group.icon_key];

                        return (
                            <div
                                key={groupKey}
                                className={`group/card mb-5 break-inside-avoid rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 flex flex-col gap-4 transition-opacity ${locked ? 'opacity-70' : ''}`}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        {icon && (
                                            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-50 dark:bg-violet-900/30 text-[#8441A4]">
                                                <Icon name={icon} className="h-4 w-4" />
                                            </span>
                                        )}
                                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                                            {group.label}
                                        </h3>
                                        {locked && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-700/50">
                                                <Icon name="lock" className="h-3.5 w-3.5" />
                                                {__('Pro', 'sky-elementor-addons')}
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={locked}
                                        onClick={() => handleClearGroup(group.input_box)}
                                        className="text-xs text-gray-400 hover:text-red-500 dark:hover:text-red-400 opacity-0 group-hover/card:opacity-100 transition-all disabled:opacity-0 disabled:cursor-not-allowed"
                                    >
                                        {__('Clear', 'sky-elementor-addons')}
                                    </button>
                                </div>

                                {group.guide && (
                                    <div className="rounded-lg border border-violet-100 dark:border-violet-900/40 bg-violet-50/60 dark:bg-violet-900/20 p-3 flex flex-col gap-2">
                                        {group.guide.title && (
                                            <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                                                {group.guide.title}
                                            </p>
                                        )}
                                        {Array.isArray(group.guide.steps) && group.guide.steps.length > 0 && (
                                            <ol className="list-decimal list-inside text-xs text-gray-600 dark:text-gray-400 space-y-0.5">
                                                {group.guide.steps.map((step, i) => (
                                                    <li key={i}>{step}</li>
                                                ))}
                                            </ol>
                                        )}
                                        {group.guide.note && (
                                            <p className="text-xs text-gray-500 dark:text-gray-500">{group.guide.note}</p>
                                        )}
                                        {Array.isArray(group.guide.links) && group.guide.links.length > 0 && (
                                            <div className="flex flex-wrap gap-2 pt-0.5">
                                                {group.guide.links.map((link, i) => (
                                                    <a
                                                        key={i}
                                                        href={link.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#8441A4] hover:bg-[#6d3488] text-white text-xs font-medium transition"
                                                    >
                                                        {link.label}
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {(group.input_box || []).filter((f) => !f.advanced && isShown(f)).map((field) => renderField(field, locked))}

                                {(group.input_box || []).some((f) => f.advanced) && (
                                    <div className="border-t border-dashed border-gray-200 dark:border-gray-700 pt-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowAdvanced((s) => ({ ...s, [groupKey]: !s[groupKey] }))}
                                            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition"
                                        >
                                            <span>{showAdvanced[groupKey] ? '▾' : '▸'}</span>
                                            {__('Advanced — paste a token manually (developers)', 'sky-elementor-addons')}
                                        </button>
                                        {showAdvanced[groupKey] && (
                                            <div className="flex flex-col gap-4 mt-3">
                                                {(group.input_box || []).filter((f) => f.advanced).map((field) => renderField(field, locked))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="px-6 pb-6 flex justify-end border-t border-gray-100 dark:border-gray-700 pt-4">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#8441A4] hover:bg-[#6d3488] text-white text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {saving ? __('Saving…', 'sky-elementor-addons') : __('Save All', 'sky-elementor-addons')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Api;
