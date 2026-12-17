import React, { useState, useEffect, useRef } from 'react';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';
import Switch from 'react-switch';

import {
  DISPLAY_ON_OPTIONS,
  SPECIAL_PAGES_OPTIONS,
  USER_ROLES_OPTIONS,
  TYPE_META,
  TYPE_ORDER,
} from './includes/customScriptsOptions';
import Icon from "./includes/Icons";
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./includes/theme";

// ── Meta helpers ──────────────────────────────────────────────────────────────
// Condition meta is stored as plain string arrays — convert to/from react-select.
const toMetaArray = (selected) => (selected || []).map((o) => o.value);
const fromMetaArray = (arr, options) => {
  const vals = arr || [];
  return options.filter((o) => vals.includes(o.value));
};

// ── Page search helpers ───────────────────────────────────────────────────────
const searchPages = async (inputValue) => {
  if (!inputValue) return [];
  try {
    const res = await apiFetch({ path: `/wp/v2/pages?search=${encodeURIComponent(inputValue)}&per_page=10&context=edit` });
    return res.map((p) => ({ label: p.title.raw || p.title.rendered, value: String(p.id) }));
  } catch {
    return [];
  }
};

const loadPageTitles = async (ids) => {
  if (!ids?.length) return {};
  const valid = ids.filter((id) => id && !isNaN(Number(id)));
  if (!valid.length) return {};
  try {
    const res = await apiFetch({ path: `/wp/v2/pages?include=${valid.join(',')}&per_page=100&context=edit` });
    return res.reduce((acc, p) => { acc[String(p.id)] = p.title.raw || p.title.rendered; return acc; }, {});
  } catch {
    return {};
  }
};

// ── Shared react-select styles ────────────────────────────────────────────────
const selectStyles = {
  control: (base, state) => ({
    ...base,
    borderColor: state.isFocused ? '#8441A4' : '#d1d5db',
    borderRadius: '0.5rem',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(132,65,164,0.2)' : 'none',
    minHeight: '38px',
    fontSize: '13px',
    '&:hover': { borderColor: '#8441A4' },
  }),
  menu:             (base) => ({ ...base, fontSize: '13px', zIndex: 9999 }),
  menuPortal:       (base) => ({ ...base, zIndex: 100000 }),
  multiValue:       (base) => ({ ...base, backgroundColor: '#f3e8ff', borderRadius: '0.375rem' }),
  multiValueLabel:  (base) => ({ ...base, color: '#6b21a8', fontSize: '12px' }),
  multiValueRemove: (base) => ({ ...base, color: '#6b21a8', ':hover': { backgroundColor: '#e9d5ff', color: '#4a044e' } }),
};

// ── Condition section ─────────────────────────────────────────────────────────
const ConditionSection = ({
  title, icon, hint, accent,
  displayOn, onDisplayOnChange,
  displaySpecial, onDisplaySpecialChange,
  displayCustom, onDisplayCustomChange,
}) => {
  const hasSpecial = displayOn.some((o) => o.value === 'special_pages');
  const hasCustom  = displayOn.some((o) => o.value === 'custom_pages');

  const handleDisplayOnChange = (selected) => {
    const next = selected || [];
    onDisplayOnChange(next);
    if (!next.some((o) => o.value === 'special_pages')) onDisplaySpecialChange([]);
    if (!next.some((o) => o.value === 'custom_pages'))  onDisplayCustomChange([]);
  };

  return (
    <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-200">
        <Icon name={icon} className={`h-3.5 w-3.5 ${accent}`} />
        {title}
      </h3>
      {hint && <p className="text-xs text-gray-500 dark:text-gray-400 -mt-1">{hint}</p>}

      <Select
        isMulti
        isClearable
        options={DISPLAY_ON_OPTIONS}
        value={displayOn}
        onChange={handleDisplayOnChange}
        placeholder={__('Select conditions...', 'sky-elementor-addons')}
        styles={selectStyles}
        menuPortalTarget={document.body}
        menuPosition="fixed"
      />

      {hasSpecial && (
        <Select
          isMulti
          isClearable
          options={SPECIAL_PAGES_OPTIONS}
          value={displaySpecial}
          onChange={(selected) => onDisplaySpecialChange(selected || [])}
          placeholder={__('Select special pages...', 'sky-elementor-addons')}
          styles={selectStyles}
          menuPortalTarget={document.body}
          menuPosition="fixed"
        />
      )}

      {hasCustom && (
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1.5">{__('Specific Pages', 'sky-elementor-addons')}</p>
          <AsyncSelect
            isMulti
            isClearable
            cacheOptions
            loadOptions={searchPages}
            value={displayCustom}
            onChange={(selected) => onDisplayCustomChange(selected || [])}
            placeholder={__('Search pages by name...', 'sky-elementor-addons')}
            styles={selectStyles}
            menuPortalTarget={document.body}
            menuPosition="fixed"
            noOptionsMessage={({ inputValue }) => (inputValue ? __('No pages found', 'sky-elementor-addons') : __('Type to search...', 'sky-elementor-addons'))}
          />
        </div>
      )}
    </div>
  );
};

// ── Type picker step ──────────────────────────────────────────────────────────
const TypePicker = ({ onPick }) => (
  <div className="px-6 py-5">
    <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
      {__('Choose what kind of snippet you want to add.', 'sky-elementor-addons')}
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {TYPE_ORDER.map((type) => {
        const meta = TYPE_META[type];
        return (
          <button
            key={type}
            type="button"
            onClick={() => onPick(type)}
            className="group flex items-start gap-3 p-4 text-left bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-purple-400 hover:shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-purple-300"
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 ${meta.tile}`}>
              <Icon name={meta.icon} className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-gray-900 dark:text-white">{meta.label}</span>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{meta.desc}</p>
            </div>
          </button>
        );
      })}
    </div>
  </div>
);

// ── Main modal ────────────────────────────────────────────────────────────────
const CustomScriptModal = ({ isOpen, onClose, mode, script, onSaveSuccess }) => {
  const [selectedType, setSelectedType] = useState(null); // create mode only

  const [title,    setTitle]    = useState('');
  const [status,   setStatus]   = useState('enabled');
  const [position, setPosition] = useState('footer');
  const [content,  setContent]  = useState('');

  const [enableSchedule, setEnableSchedule] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate,   setEndDate]   = useState('');

  const [displayOn,      setDisplayOn]      = useState([]);
  const [displaySpecial, setDisplaySpecial] = useState([]);
  const [displayCustom,  setDisplayCustom]  = useState([]);
  const [notDisplayOn,      setNotDisplayOn]      = useState([]);
  const [notDisplaySpecial, setNotDisplaySpecial] = useState([]);
  const [notDisplayCustom,  setNotDisplayCustom]  = useState([]);
  const [userRoles, setUserRoles] = useState([]);

  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const titleRef = useRef(null);

  const currentType = mode === 'edit' ? (script?.meta?.sky_script_type || 'js') : selectedType;
  const showTypePicker = mode === 'create' && !selectedType;

  // Populate form from existing meta on open
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSelectedType(null);

    if (mode === 'edit' && script) {
      const m = script.meta || {};
      setTitle(script.title?.raw || script.title?.rendered || '');
      setStatus(m.sky_script_status || 'enabled');
      setPosition(m.sky_script_position || 'footer');
      setContent(m.sky_script_content || '');
      const hasStart = m.sky_script_start_date || '';
      const hasEnd   = m.sky_script_end_date || '';
      setStartDate(hasStart);
      setEndDate(hasEnd);
      setEnableSchedule(!!(hasStart || hasEnd));
      setDisplayOn(fromMetaArray(m.sky_script_display_on, DISPLAY_ON_OPTIONS));
      setDisplaySpecial(fromMetaArray(m.sky_script_display_special_pages, SPECIAL_PAGES_OPTIONS));
      setNotDisplayOn(fromMetaArray(m.sky_script_not_display_on, DISPLAY_ON_OPTIONS));
      setNotDisplaySpecial(fromMetaArray(m.sky_script_not_display_special_pages, SPECIAL_PAGES_OPTIONS));
      setUserRoles(fromMetaArray(m.sky_script_display_roles?.length ? m.sky_script_display_roles : ['all_users'], USER_ROLES_OPTIONS));

      const displayIds = m.sky_script_display_custom_pages || [];
      const excludeIds = m.sky_script_not_display_custom_pages || [];
      const allIds = [...new Set([...displayIds, ...excludeIds])];
      if (allIds.length) {
        loadPageTitles(allIds).then((titles) => {
          setDisplayCustom(displayIds.map((id) => ({ value: String(id), label: titles[String(id)] || `Page #${id}` })));
          setNotDisplayCustom(excludeIds.map((id) => ({ value: String(id), label: titles[String(id)] || `Page #${id}` })));
        });
      } else {
        setDisplayCustom([]);
        setNotDisplayCustom([]);
      }
    } else {
      setTitle('');
      setStatus('enabled');
      setPosition('footer');
      setContent('');
      setEnableSchedule(false);
      setStartDate('');
      setEndDate('');
      setDisplayOn([]);
      setDisplaySpecial([]);
      setDisplayCustom([]);
      setNotDisplayOn([]);
      setNotDisplaySpecial([]);
      setNotDisplayCustom([]);
      setUserRoles(fromMetaArray(['all_users'], USER_ROLES_OPTIONS));
    }
  }, [isOpen, mode, script?.id]);

  // Escape to close
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Focus the name field once the form is visible
  useEffect(() => {
    if (isOpen && !showTypePicker && titleRef.current) {
      titleRef.current.focus();
    }
  }, [isOpen, showTypePicker]);

  const buildPayload = () => ({
    title: title.trim(),
    status: 'publish',
    meta: {
      sky_script_type:                      currentType,
      sky_script_content:                   content,
      sky_script_position:                  position,
      sky_script_status:                    status,
      sky_script_start_date:                enableSchedule ? startDate : '',
      sky_script_end_date:                  enableSchedule ? endDate : '',
      sky_script_display_on:                toMetaArray(displayOn),
      sky_script_not_display_on:            toMetaArray(notDisplayOn),
      sky_script_display_special_pages:     toMetaArray(displaySpecial),
      sky_script_not_display_special_pages: toMetaArray(notDisplaySpecial),
      sky_script_display_custom_pages:      toMetaArray(displayCustom),
      sky_script_not_display_custom_pages:  toMetaArray(notDisplayCustom),
      sky_script_display_roles:             toMetaArray(userRoles),
    },
  });

  // Tab inserts two spaces instead of moving focus — basic code-editor feel.
  const handleCodeKeyDown = (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const el = e.target;
    const start = el.selectionStart;
    const end   = el.selectionEnd;
    setContent(content.slice(0, start) + '  ' + content.slice(end));
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2; });
  };

  const handleSave = async () => {
    if (!title.trim()) { setError(__('Script title is required.', 'sky-elementor-addons')); return; }
    setSaving(true);
    setError('');
    try {
      const payload  = buildPayload();
      const response = mode === 'edit' && script?.id
        ? await apiFetch({ path: `/wp/v2/sky-custom-scripts/${script.id}`, method: 'PUT', data: payload })
        : await apiFetch({ path: '/wp/v2/sky-custom-scripts', method: 'POST', data: payload });
      onSaveSuccess(response, mode);
      onClose();
    } catch (err) {
      setError(err?.message || __('Something went wrong. Please try again.', 'sky-elementor-addons'));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const typeMeta = currentType ? TYPE_META[currentType] : null;

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? __('Edit script', 'sky-elementor-addons') : __('New script', 'sky-elementor-addons')}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-3xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'create' && selectedType && (
              <button
                type="button"
                onClick={() => setSelectedType(null)}
                title={__('Back to script types', 'sky-elementor-addons')}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                <Icon name="arrowLeft" className="h-3.5 w-3.5" />
              </button>
            )}
            {typeMeta && (
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0 ${typeMeta.tile}`}>
                <Icon name={typeMeta.icon} className="h-3.5 w-3.5" />
              </div>
            )}
            <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">
              {mode === 'edit'
                ? __('Edit Script', 'sky-elementor-addons')
                : selectedType
                  ? `${__('New', 'sky-elementor-addons')} ${typeMeta.label}`
                  : __('New Script', 'sky-elementor-addons')}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label={__('Close', 'sky-elementor-addons')}
            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-200 rounded-lg transition-colors"
          >
            <Icon name="xmark" className="h-4 w-4" />
          </button>
        </div>

        {/* ── Type picker step ── */}
        {showTypePicker && <TypePicker onPick={(type) => setSelectedType(type)} />}

        {/* ── Form step ── */}
        {!showTypePicker && (
          <>
            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">

              {/* Name + status */}
              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    {__('Script Title', 'sky-elementor-addons')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={titleRef}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={__('e.g. Header Tracking Code', 'sky-elementor-addons')}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:placeholder-gray-400"
                  />
                </div>
                <div className="flex flex-col items-center gap-1.5 pb-1">
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{__('Status', 'sky-elementor-addons')}</span>
                  <Switch
                    checked={status === 'enabled'}
                    onChange={(checked) => setStatus(checked ? 'enabled' : 'disabled')}
                    onColor={SWITCH_ON_COLOR}
                    onHandleColor={SWITCH_ON_HANDLE_COLOR}
                    handleDiameter={22}
                    uncheckedIcon={false}
                    checkedIcon={false}
                    boxShadow="0px 1px 5px rgba(0,0,0,0.4)"
                    height={12}
                    width={36}
                  />
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    {status === 'enabled' ? __('Enabled', 'sky-elementor-addons') : __('Disabled', 'sky-elementor-addons')}
                  </span>
                </div>
              </div>

              {/* Code editor */}
              <div>
                <div className="rounded-lg overflow-hidden border border-gray-300 dark:border-gray-700 shadow-sm">
                  {/* Editor title bar */}
                  <div className="flex items-center justify-between gap-3 px-3 py-2 bg-gray-800 dark:bg-gray-950">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex gap-1.5 flex-shrink-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                      </span>
                      <span className="flex items-center gap-1.5 text-xs font-mono text-gray-300 truncate">
                        <Icon name={currentType === 'css' ? "fileCode" : "code"} className="h-4 w-4" />
                        {currentType === 'css' ? 'styles.css' : 'script.js'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="hidden sm:inline text-[11px] text-gray-400">{__('Load in', 'sky-elementor-addons')}</span>
                      <div className="flex items-center p-0.5 bg-gray-700 rounded-md">
                        <button
                          type="button"
                          onClick={() => setPosition('header')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                            position === 'header'
                              ? 'bg-purple-600 text-white'
                              : 'text-gray-300 hover:text-white'
                          }`}
                        >
                          {__('Header', 'sky-elementor-addons')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPosition('footer')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                            position === 'footer'
                              ? 'bg-purple-600 text-white'
                              : 'text-gray-300 hover:text-white'
                          }`}
                        >
                          {__('Footer', 'sky-elementor-addons')}
                        </button>
                      </div>
                    </div>
                  </div>
                  {/* Editor body */}
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onKeyDown={handleCodeKeyDown}
                    rows={14}
                    spellCheck={false}
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    placeholder={currentType === 'css'
                      ? '/* Paste raw CSS here — e.g. */\n.my-class {\n  color: #8441A4;\n}'
                      : '// Paste raw JavaScript here — e.g.\nconsole.log( "Hello from Sky Addons" );'}
                    className="block w-full px-4 py-3 font-mono text-[13px] leading-6 bg-gray-900 text-gray-100 placeholder-gray-500 border-0 resize-y focus:outline-none focus:ring-0"
                  />
                </div>
                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                  {currentType === 'css'
                    ? __('Paste raw CSS only — the <style> tag is added automatically.', 'sky-elementor-addons')
                    : __('Paste raw JavaScript only — the <script> tag is added automatically.', 'sky-elementor-addons')}
                </p>
              </div>

              {/* Schedule */}
              <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableSchedule}
                    onChange={(e) => setEnableSchedule(e.target.checked)}
                    className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                  />
                  <span className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-200">
                    <Icon name="clock" className="h-3.5 w-3.5 text-purple-500" />
                    {__('Schedule', 'sky-elementor-addons')}
                  </span>
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 -mt-1">
                  {__('Limit when this snippet loads. Leave a field blank for no bound.', 'sky-elementor-addons')}
                </p>
                {enableSchedule && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        {__('Start Date', 'sky-elementor-addons')}
                      </label>
                      <input
                        type="datetime-local"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        {__('End Date', 'sky-elementor-addons')}
                      </label>
                      <input
                        type="datetime-local"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Targeting */}
              <ConditionSection
                title={__('Display On', 'sky-elementor-addons')}
                icon="locationDot"
                accent="text-emerald-500"
                hint={__('Where this snippet should load. Leave empty to load everywhere.', 'sky-elementor-addons')}
                displayOn={displayOn}
                onDisplayOnChange={setDisplayOn}
                displaySpecial={displaySpecial}
                onDisplaySpecialChange={setDisplaySpecial}
                displayCustom={displayCustom}
                onDisplayCustomChange={setDisplayCustom}
              />

              <ConditionSection
                title={__('Exclude From', 'sky-elementor-addons')}
                icon="ban"
                accent="text-rose-500"
                hint={__('Exclusions always win over the rules above.', 'sky-elementor-addons')}
                displayOn={notDisplayOn}
                onDisplayOnChange={setNotDisplayOn}
                displaySpecial={notDisplaySpecial}
                onDisplaySpecialChange={setNotDisplaySpecial}
                displayCustom={notDisplayCustom}
                onDisplayCustomChange={setNotDisplayCustom}
              />

              <div className="space-y-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-200">
                  <Icon name="userGroup" className="h-3.5 w-3.5 text-indigo-500" />
                  {__('User Roles', 'sky-elementor-addons')}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 -mt-1">
                  {__('Select "All Users" to load for everyone, or restrict to matching roles.', 'sky-elementor-addons')}
                </p>
                <Select
                  isMulti
                  isClearable
                  options={USER_ROLES_OPTIONS}
                  value={userRoles}
                  onChange={(selected) => setUserRoles(selected || [])}
                  placeholder={__('Select user roles...', 'sky-elementor-addons')}
                  styles={selectStyles}
                  menuPortalTarget={document.body}
                  menuPosition="fixed"
                />
              </div>

              {error && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400">
                  {error}
                </div>
              )}
            </div>

            {/* ── Footer ── */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
              >
                {__('Close', 'sky-elementor-addons')}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    {__('Saving...', 'sky-elementor-addons')}
                  </span>
                ) : __('Save', 'sky-elementor-addons')}
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
};

export default CustomScriptModal;
