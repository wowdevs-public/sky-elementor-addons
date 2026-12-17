import React, { useState, useEffect, useRef } from 'react';
import { __ } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';
import Switch from 'react-switch';
import Swal from 'sweetalert2';

import {
  DISPLAY_ON_OPTIONS,
  SPECIAL_PAGES_OPTIONS,
  USER_ROLES_OPTIONS,
  TYPE_LABELS,
  TYPE_META,
  TYPE_ORDER,
  typeColor,
  BASE_SCOPE_OPTIONS,
  SCOPE_LEGACY,
  SCOPED_TYPES,
  SCOPE_EXCLUDED_POST_TYPES,
  postStatusLabel,
} from './includes/themeBuilderOptions';
import Icon from "./includes/Icons";
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./includes/theme";

// ── Meta helpers ──────────────────────────────────────────────────────────────
// All array meta stored as [{value:"..."}] — convert to/from react-select format.
const toMetaArray = (selected) => (selected || []).map((o) => ({ value: o.value }));
const fromMetaArray = (meta, options) => {
  const vals = (meta || []).map((item) => item.value);
  return options.filter((o) => vals.includes(o.value));
};

// Scope meta is a single value in the same [{value}] envelope as every other
// theme builder array meta. '' means "not set" — the legacy scope — so it is
// written as an empty array, exactly what a template saved before this control
// existed already has.
const toScopeMeta = (value) => (value ? [{ value }] : []);
const fromScopeMeta = (meta) => {
  const first = (meta || [])[0];
  return first?.value || SCOPE_LEGACY;
};

// Registered public post types, for the scope selector.
// Primary source is SkyAddonsConfig.post_types (built in PHP, see
// Core::get_viewable_post_types) — it includes CPTs without REST support and
// works when the REST API is blocked. The REST call is only a fallback.
// `viewable` is only returned in the `edit` context; with `view` it is always
// missing, so the filter drops every post type and the list stays empty.
const fetchPostTypeOptions = async () => {
  const fromConfig = window.SkyAddonsConfig?.post_types;
  if (Array.isArray(fromConfig) && fromConfig.length) {
    return fromConfig.filter((t) => t?.value && !SCOPE_EXCLUDED_POST_TYPES.includes(t.value));
  }

  try {
    const types = await apiFetch({ path: '/wp/v2/types?context=edit' });
    return Object.values(types || {})
      .filter((t) => t?.slug && t?.viewable && !SCOPE_EXCLUDED_POST_TYPES.includes(t.slug))
      .map((t) => ({ label: t.name || t.slug, value: t.slug }));
  } catch (e) {
    return [];
  }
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
  // Portal the menu to <body> so it is never clipped by the modal's scroll area.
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

  const handleDisplayOnChange = (selected) => {
    onDisplayOnChange(selected || []);
    if (!(selected || []).some((o) => o.value === 'special_pages')) {
      onDisplaySpecialChange([]);
    }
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
    </div>
  );
};

// ── Type picker step ──────────────────────────────────────────────────────────
const TypePicker = ({ proInit, onPick }) => (
  <div className="px-6 py-5">
    <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
      {__('Choose what kind of template you want to build.', 'sky-elementor-addons')}
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {TYPE_ORDER.map((type) => {
        const meta   = TYPE_META[type];
        const color  = typeColor(type);
        const locked = meta.pro && !proInit;
        return (
          <button
            key={type}
            type="button"
            onClick={() => onPick(type, locked)}
            className={`group flex items-start gap-3 p-4 text-left bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-purple-400 hover:shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-purple-300 ${locked ? 'opacity-70 hover:opacity-100' : ''}`}
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 ${color.tile}`}>
              <Icon name={meta.icon} className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">{meta.label}</span>
                {meta.pro && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-amber-100 text-amber-700 rounded dark:bg-amber-900/40 dark:text-amber-300">
                    {__('Pro', 'sky-elementor-addons')}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{meta.desc}</p>
            </div>
          </button>
        );
      })}
    </div>
  </div>
);

// ── Main modal ────────────────────────────────────────────────────────────────
const ThemeBuilderModal = ({ isOpen, onClose, mode, layout, onSaveSuccess }) => {
  const config  = window.SkyAddonsConfig || {};
  const proInit = !!config.pro_init;

  const [selectedType, setSelectedType] = useState(null); // create mode only

  const [title,          setTitle]          = useState('');
  const [status,         setStatus]         = useState('enabled');
  const [displayOn,      setDisplayOn]      = useState([]);
  const [displaySpecial, setDisplaySpecial] = useState([]);
  const [displayCustom,  setDisplayCustom]  = useState([]);
  const [notDisplayOn,      setNotDisplayOn]      = useState([]);
  const [notDisplaySpecial, setNotDisplaySpecial] = useState([]);
  const [notDisplayCustom,  setNotDisplayCustom]  = useState([]);
  const [userRoles,    setUserRoles]    = useState([]);
  const [hookName,     setHookName]     = useState('');
  const [hookPriority, setHookPriority] = useState(10);
  const [postTypeScope, setPostTypeScope] = useState(SCOPE_LEGACY);
  const [postTypeOptions, setPostTypeOptions] = useState([]);

  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');
  const [savedId, setSavedId] = useState(null);
  // Post status of the template being edited: null until it exists.
  const [postStatus, setPostStatus] = useState(null);

  const titleRef = useRef(null);

  const currentType  = mode === 'edit' ? layout?.meta?.wowdevs_theme_builder_type : selectedType;
  const isCustomHook = currentType === 'custom_hooks';
  const isScoped     = SCOPED_TYPES.includes(currentType);
  const scopeOptions = [...BASE_SCOPE_OPTIONS, ...postTypeOptions];
  // The post type list loads asynchronously. Until it arrives a saved CPT slug
  // has no matching option — never fall back to the first option, that would
  // display "Default" while state still holds the slug, and a save in that
  // window would silently rewrite the template's scope. Show the raw slug
  // instead; the real label swaps in once the fetch resolves.
  const scopeValue =
    scopeOptions.find((o) => o.value === postTypeScope) ||
    (postTypeScope ? { value: postTypeScope, label: postTypeScope } : BASE_SCOPE_OPTIONS[0]);
  const showTypePicker = mode === 'create' && !selectedType;

  // Populate form from existing meta on open
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSavedId(null);
    setPostStatus(null);
    setSelectedType(null);

    if (mode === 'edit' && layout) {
      const m = layout.meta;
      setTitle(layout.title?.raw || layout.title?.rendered || '');
      setStatus(m.wowdevs_theme_builder_status || 'enabled');
      setDisplayOn(fromMetaArray(m.wowdevs_theme_builder_display_on, DISPLAY_ON_OPTIONS));
      setDisplaySpecial(fromMetaArray(m.wowdevs_theme_builder_display_special_pages, SPECIAL_PAGES_OPTIONS));
      setNotDisplayOn(fromMetaArray(m.wowdevs_theme_builder_not_display_on, DISPLAY_ON_OPTIONS));
      setNotDisplaySpecial(fromMetaArray(m.wowdevs_theme_builder_not_display_special_pages, SPECIAL_PAGES_OPTIONS));
      setUserRoles(fromMetaArray(m.wowdevs_theme_builder_display_roles, USER_ROLES_OPTIONS));
      setHookName(m.wowdevs_theme_builder_hook || '');
      setHookPriority(m.wowdevs_theme_builder_hook_priority || 10);
      setPostTypeScope(fromScopeMeta(m.wowdevs_theme_builder_post_type));
      setSavedId(layout.id);
      setPostStatus(layout.status || null);

      const displayIds = (m.wowdevs_theme_builder_display_custom_pages || []).map((i) => i.value);
      const excludeIds = (m.wowdevs_theme_builder_not_display_custom_pages || []).map((i) => i.value);
      const allIds = [...new Set([...displayIds, ...excludeIds])];

      if (allIds.length) {
        loadPageTitles(allIds).then((titles) => {
          setDisplayCustom(displayIds.map((id) => ({ value: id, label: titles[id] || `Page #${id}` })));
          setNotDisplayCustom(excludeIds.map((id) => ({ value: id, label: titles[id] || `Page #${id}` })));
        });
      } else {
        setDisplayCustom([]);
        setNotDisplayCustom([]);
      }
    } else {
      setTitle('');
      setStatus('enabled');
      setDisplayOn([]);
      setDisplaySpecial([]);
      setDisplayCustom([]);
      setNotDisplayOn([]);
      setNotDisplaySpecial([]);
      setNotDisplayCustom([]);
      setUserRoles([]);
      setHookName('');
      setHookPriority(10);
      setPostTypeScope(SCOPE_LEGACY);
    }
  }, [isOpen, mode, layout?.id]);

  // Post types for the scope selector — fetched once, on first open.
  useEffect(() => {
    if (!isOpen || postTypeOptions.length) return;
    let cancelled = false;
    fetchPostTypeOptions().then((options) => {
      if (!cancelled) setPostTypeOptions(options);
    });
    return () => { cancelled = true; };
  }, [isOpen]);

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

  const buildMeta = () => ({
    wowdevs_theme_builder_type:                      currentType,
    wowdevs_theme_builder_status:                    status,
    wowdevs_theme_builder_display_on:                toMetaArray(displayOn),
    wowdevs_theme_builder_not_display_on:            toMetaArray(notDisplayOn),
    wowdevs_theme_builder_display_special_pages:     toMetaArray(displaySpecial),
    wowdevs_theme_builder_not_display_special_pages: toMetaArray(notDisplaySpecial),
    wowdevs_theme_builder_display_custom_pages:      toMetaArray(displayCustom),
    wowdevs_theme_builder_not_display_custom_pages:  toMetaArray(notDisplayCustom),
    wowdevs_theme_builder_display_roles:             toMetaArray(userRoles),
    wowdevs_theme_builder_hook:                      hookName,
    wowdevs_theme_builder_hook_priority:             Number(hookPriority) || 10,
    // Only Single/Archive carry a scope. Other types always write [] so a stray
    // value can never widen a header or footer.
    wowdevs_theme_builder_post_type:                 isScoped ? toScopeMeta(postTypeScope) : [],
  });

  const handlePickType = (type, locked) => {
    if (locked) {
      Swal.fire(__('Pro Feature', 'sky-elementor-addons'), __('This template type is available in the Pro version.', 'sky-elementor-addons'), 'info');
      return;
    }
    setSelectedType(type);
  };

  // `nextStatus` is the post status to write ('publish' | 'draft'), or null to keep the
  // current one. Only a published template renders on the site, so saving an existing
  // draft must never publish it as a side effect.
  const handleSave = async (nextStatus = null) => {
    if (!title.trim()) { setError(__('Template name is required.', 'sky-elementor-addons')); return; }
    setSaving(nextStatus || 'update');
    setError('');
    try {
      const payload = { title: title.trim(), meta: buildMeta() };
      if (nextStatus) payload.status = nextStatus;
      // savedId is set once the template exists (edit mode, or after the first save in
      // create mode), so a second click updates it instead of creating another copy.
      const response = savedId
        ? await apiFetch({ path: `/wp/v2/wowdevs-hooks/${savedId}`, method: 'POST', data: payload })
        : await apiFetch({ path: '/wp/v2/wowdevs-hooks', method: 'POST', data: payload });
      onSaveSuccess(response, savedId ? 'edit' : 'create');
      setSavedId(response.id);
      setPostStatus(response.status);
    } catch (err) {
      setError(err?.message || __('Something went wrong. Please try again.', 'sky-elementor-addons'));
    } finally {
      setSaving(false);
    }
  };

  const elementorUrl = savedId ? `${config.web_url}/wp-admin/post.php?post=${savedId}&action=elementor` : null;
  const isPublished  = postStatus === 'publish';

  const savingLabel = (
    <span className="flex items-center gap-2">
      <svg className="animate-spin h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      {__('Saving...', 'sky-elementor-addons')}
    </span>
  );

  if (!isOpen) return null;

  const typeMeta  = currentType ? TYPE_META[currentType] : null;
  const typeClr   = currentType ? typeColor(currentType) : null;

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'edit' ? __('Edit template', 'sky-elementor-addons') : __('New template', 'sky-elementor-addons')}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'create' && selectedType && (
              <button
                type="button"
                onClick={() => setSelectedType(null)}
                title={__('Back to template types', 'sky-elementor-addons')}
                className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                <Icon name="arrowLeft" className="h-3.5 w-3.5" />
              </button>
            )}
            {typeMeta && (
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0 ${typeClr.tile}`}>
                <Icon name={typeMeta.icon} className="h-3.5 w-3.5" />
              </div>
            )}
            <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">
              {mode === 'edit'
                ? __('Edit Template', 'sky-elementor-addons')
                : selectedType
                  ? `${__('New', 'sky-elementor-addons')} ${TYPE_LABELS[currentType] || currentType}`
                  : __('New Template', 'sky-elementor-addons')}
            </h2>
            {postStatus && !isPublished && (
              <span className="flex-shrink-0 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                {postStatusLabel(postStatus)}
              </span>
            )}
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
        {showTypePicker && <TypePicker proInit={proInit} onPick={handlePickType} />}

        {/* ── Form step ── */}
        {!showTypePicker && (
          <>
            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">

              <div className="flex items-end gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    {__('Template Name', 'sky-elementor-addons')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={titleRef}
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSave(savedId ? null : 'publish')}
                    placeholder={__('e.g. Main Header', 'sky-elementor-addons')}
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

              {isScoped && (
                <div className="p-4 bg-sky-50 dark:bg-sky-900/10 rounded-lg border border-sky-200 dark:border-sky-800">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    {__('Applies To', 'sky-elementor-addons')}
                  </label>
                  <Select
                    options={scopeOptions}
                    value={scopeValue}
                    onChange={(option) => setPostTypeScope(option?.value ?? SCOPE_LEGACY)}
                    styles={selectStyles}
                    menuPortalTarget={document.body}
                    menuPosition="fixed"
                    isLoading={!postTypeOptions.length}
                    isSearchable
                  />
                  <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                    {currentType === 'single'
                      ? __('Default keeps the original behaviour: posts only. Pick a post type to design its single layout, or "Any Post Type" to cover pages, products and every custom type.', 'sky-elementor-addons')
                      : __('Default keeps the original behaviour: post archives only. Pick a post type to target its archive, or "Any Post Type" to cover custom taxonomies, post type archives and search results.', 'sky-elementor-addons')}
                  </p>
                </div>
              )}

              {isCustomHook && (
                <div className="flex gap-4 p-4 bg-amber-50 dark:bg-amber-900/10 rounded-lg border border-amber-200 dark:border-amber-800">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{__('Hook Name', 'sky-elementor-addons')}</label>
                    <input
                      type="text"
                      value={hookName}
                      onChange={(e) => setHookName(e.target.value)}
                      placeholder="e.g. wp_footer"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
                    />
                  </div>
                  <div className="w-28">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{__('Priority', 'sky-elementor-addons')}</label>
                    <input
                      type="number"
                      value={hookPriority}
                      onChange={(e) => setHookPriority(e.target.value)}
                      min={1}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <ConditionSection
                title={__('Display On', 'sky-elementor-addons')}
                icon="locationDot"
                accent="text-emerald-500"
                hint={__('Where this template should appear.', 'sky-elementor-addons')}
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
                  {__('Leave empty to show to everyone. Selecting roles restricts to matching users only.', 'sky-elementor-addons')}
                </p>
                <Select
                  isMulti
                  isClearable
                  options={USER_ROLES_OPTIONS}
                  value={userRoles}
                  onChange={(selected) => setUserRoles(selected || [])}
                  placeholder={__('No restriction (all users)...', 'sky-elementor-addons')}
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
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex-shrink-0 gap-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
              >
                {__('Close', 'sky-elementor-addons')}
              </button>

              <div className="flex flex-wrap items-center justify-end gap-3">
                {elementorUrl && (
                  <a
                    href={elementorUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors"
                    style={{ backgroundColor: '#92003B' }}
                  >
                    {__('Edit with Elementor', 'sky-elementor-addons')}
                    <Icon name="arrowUpRightFromSquare" className="h-4 w-4" />
                  </a>
                )}
                {isPublished ? (
                  <button
                    type="button"
                    onClick={() => handleSave()}
                    disabled={!!saving}
                    className="px-5 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? savingLabel : __('Update', 'sky-elementor-addons')}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSave('draft')}
                      disabled={!!saving}
                      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {saving === 'draft' ? savingLabel : __('Save Draft', 'sky-elementor-addons')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave('publish')}
                      disabled={!!saving}
                      className="px-5 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                    >
                      {saving === 'publish' ? savingLabel : __('Publish', 'sky-elementor-addons')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
};

export default ThemeBuilderModal;
