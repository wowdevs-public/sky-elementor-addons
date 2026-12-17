import { __ } from '@wordpress/i18n';
import { PluginSidebar } from '@wordpress/editor';
import { PanelBody, TextControl, SelectControl } from '@wordpress/components';
import { __experimentalInputControl as NumberControl } from '@wordpress/components';
import { registerPlugin } from '@wordpress/plugins';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState, useEffect } from 'react';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';

import './style.scss';

const skyIcon = SkyAddonsConfig.assets_url + 'images/app-icon-text.svg';

const metaKeys = {
  displayOn: 'wowdevs_theme_builder_display_on',
  notDisplayOn: 'wowdevs_theme_builder_not_display_on',
  displaySpecialPages: 'wowdevs_theme_builder_display_special_pages',
  notDisplaySpecialPages: 'wowdevs_theme_builder_not_display_special_pages',
  displayCustomPages: 'wowdevs_theme_builder_display_custom_pages',
  notDisplayCustomPages: 'wowdevs_theme_builder_not_display_custom_pages',
  builderType: 'wowdevs_theme_builder_type',
  userRoles: 'wowdevs_theme_builder_display_roles',
  builderStatus: 'wowdevs_theme_builder_status',
  customHook: 'wowdevs_theme_builder_hook',
  customHookPriority: 'wowdevs_theme_builder_hook_priority',
};

// ── Option lists ──────────────────────────────────────────────────────────────

const displayOnOptions = [
  { label: 'Entire Site', value: 'entire_site' },
  { label: 'All Pages', value: 'all_pages' },
  { label: 'All Posts', value: 'all_posts' },
  { label: 'Special Pages', value: 'special_pages' },
];

const specialPagesOptions = [
  { label: 'Front Page', value: 'front_page' },
  { label: 'Blog Page', value: 'blog_page' },
  { label: 'Archive Page', value: 'archive_page' },
  { label: 'Search Page', value: 'search_page' },
  { label: '404 Page', value: '404_page' },
];

const layoutTypes = [
  { label: 'Header', value: 'header' },
  { label: 'Footer', value: 'footer' },
  { label: 'Archive', value: 'archive' },
  { label: 'Custom Hooks', value: 'custom_hooks' },
  { label: 'Single', value: 'single' },
  { label: '404', value: '404' },
];

const userRolesOptions = [
  { label: 'All Users', value: 'all_users' },
  { label: 'Logged In', value: 'logged_in' },
  { label: 'Logged Out', value: 'logged_out' },
  { label: 'Administrator', value: 'administrator' },
  { label: 'Editor', value: 'editor' },
  { label: 'Author', value: 'author' },
  { label: 'Contributor', value: 'contributor' },
  { label: 'Subscriber', value: 'subscriber' },
];

// ── Meta helpers ──────────────────────────────────────────────────────────────

// Reconstruct [{label,value}] objects from stored [{value}] meta using an options list
const fromMeta = (meta, options) => {
  const vals = (meta || []).map(item => item.value);
  return options.filter(o => vals.includes(o.value));
};

// ── Page search ───────────────────────────────────────────────────────────────

const fetchPages = async (inputValue) => {
  if (!inputValue) return [];
  const response = await wp.apiFetch({ path: `/wp/v2/pages?search=${encodeURIComponent(inputValue)}&per_page=10` });
  return response.map(page => ({ label: page.title.rendered, value: String(page.id) }));
};

const fetchPageTitles = async (pageIds) => {
  if (!pageIds?.length) return {};
  const validIds = pageIds.filter(id => id && !isNaN(Number(id)));
  if (!validIds.length) return {};
  try {
    const response = await wp.apiFetch({ path: `/wp/v2/pages?include=${validIds.join(',')}&per_page=100` });
    return response.reduce((acc, page) => { acc[String(page.id)] = page.title.rendered; return acc; }, {});
  } catch {
    return {};
  }
};

// ── react-select styles scoped to Gutenberg sidebar ───────────────────────────

const selectStyles = {
  control: (base) => ({ ...base, fontSize: '12px', minHeight: '36px', borderRadius: '4px' }),
  menu: (base) => ({ ...base, fontSize: '12px', zIndex: 9999 }),
  multiValue: (base) => ({ ...base, backgroundColor: '#f0e6ff', borderRadius: '3px' }),
  multiValueLabel: (base) => ({ ...base, color: '#6b21a8', fontSize: '11px' }),
  multiValueRemove: (base) => ({ ...base, color: '#6b21a8', ':hover': { backgroundColor: '#ddd6fe', color: '#4a044e' } }),
};

// ── Component ─────────────────────────────────────────────────────────────────

const WowDevsThemeBuilder = () => {
  const { editPost } = useDispatch('core/editor');
  const meta = useSelect((select) => select('core/editor').getEditedPostAttribute('meta'), []);

  const [builderStatus, setBuilderStatus] = useState('enabled');
  const [builderType, setBuilderType] = useState('');
  const [displayOn, setDisplayOn] = useState([]);
  const [notDisplayOn, setNotDisplayOn] = useState([]);
  const [displaySpecialPages, setDisplaySpecialPages] = useState([]);
  const [notDisplaySpecialPages, setNotDisplaySpecialPages] = useState([]);
  const [displayCustomPages, setDisplayCustomPages] = useState([]);
  const [notDisplayCustomPages, setNotDisplayCustomPages] = useState([]);
  const [displayUserRoles, setDisplayUserRoles] = useState([]);

  // Load from meta — reconstruct option objects so react-select can render chips
  useEffect(() => {
    if (!meta) return;

    setBuilderStatus(meta[metaKeys.builderStatus] || 'enabled');
    setBuilderType(meta[metaKeys.builderType] || '');
    setDisplayOn(fromMeta(meta[metaKeys.displayOn], displayOnOptions));
    setNotDisplayOn(fromMeta(meta[metaKeys.notDisplayOn], displayOnOptions));
    setDisplaySpecialPages(fromMeta(meta[metaKeys.displaySpecialPages], specialPagesOptions));
    setNotDisplaySpecialPages(fromMeta(meta[metaKeys.notDisplaySpecialPages], specialPagesOptions));
    setDisplayUserRoles(fromMeta(meta[metaKeys.userRoles], userRolesOptions));

    // Custom pages: stored IDs need title lookup to render readable chips
    const displayIds = (meta[metaKeys.displayCustomPages] || []).map(i => i.value);
    const excludeIds = (meta[metaKeys.notDisplayCustomPages] || []).map(i => i.value);
    const allIds = [...new Set([...displayIds, ...excludeIds])];

    if (allIds.length) {
      fetchPageTitles(allIds).then(titles => {
        setDisplayCustomPages(displayIds.map(id => ({ value: id, label: titles[id] || `Page #${id}` })));
        setNotDisplayCustomPages(excludeIds.map(id => ({ value: id, label: titles[id] || `Page #${id}` })));
      });
    } else {
      setDisplayCustomPages([]);
      setNotDisplayCustomPages([]);
    }
  }, [meta]);

  // Pre-fill type from URL when creating a new template (e.g. ?type=header)
  useEffect(() => {
    const typeFromUrl = new URLSearchParams(window.location.search).get('type');
    if (typeFromUrl) {
      setBuilderType(typeFromUrl);
      editPost({ meta: { [metaKeys.builderType]: typeFromUrl, [metaKeys.builderStatus]: 'enabled' } });
      setBuilderStatus('enabled');
    }
  }, []);

  // Save helper — always writes [{value:"..."}] format to match PHP expectation
  const saveMeta = (key, value) => {
    const formatted = Array.isArray(value)
      ? value.map(item => ({ value: item.value ?? item }))
      : value;
    editPost({ meta: { [key]: formatted } });
  };

  const hasSpecialDisplay = displayOn.some(o => o.value === 'special_pages');
  const hasSpecialNotDisplay = notDisplayOn.some(o => o.value === 'special_pages');

  return (
    <PluginSidebar name="wowdevs-theme-builder" title={__('Theme Builder Settings')}>

      {/* Layout */}
      <PanelBody title={__('Layout')} initialOpen={false}>
        <SelectControl
          label={__('Layout Type')}
          value={builderType}
          options={layoutTypes}
          onChange={(value) => { setBuilderType(value); saveMeta(metaKeys.builderType, value); }}
        />
        <SelectControl
          label={__('Status')}
          value={builderStatus}
          options={[
            { label: 'Enabled', value: 'enabled' },
            { label: 'Disabled', value: 'disabled' },
          ]}
          onChange={(value) => { setBuilderStatus(value); saveMeta(metaKeys.builderStatus, value); }}
        />
        {'custom_hooks' === builderType && (
          <TextControl
            label={__('Hook Name')}
            value={meta?.[metaKeys.customHook] || ''}
            onChange={(value) => editPost({ meta: { [metaKeys.customHook]: value } })}
          />
        )}
        {'custom_hooks' === builderType && (
          <NumberControl
            label={__('Hook Priority')}
            value={meta?.[metaKeys.customHookPriority] || 10}
            onChange={(value) => editPost({ meta: { [metaKeys.customHookPriority]: value } })}
          />
        )}
      </PanelBody>

      {/* Display On */}
      <PanelBody title={__('Display On')} initialOpen={false}>
        <Select
          isMulti
          isClearable
          options={displayOnOptions}
          value={displayOn}
          styles={selectStyles}
          placeholder={__('Select conditions...')}
          onChange={(selected) => {
            const val = selected || [];
            setDisplayOn(val);
            saveMeta(metaKeys.displayOn, val);
            // Clear special pages sub-selection when special_pages is removed
            if (!val.some(o => o.value === 'special_pages')) {
              setDisplaySpecialPages([]);
              saveMeta(metaKeys.displaySpecialPages, []);
            }
          }}
        />

        {hasSpecialDisplay && (
          <div style={{ marginTop: '8px' }}>
            <Select
              isMulti
              isClearable
              options={specialPagesOptions}
              value={displaySpecialPages}
              styles={selectStyles}
              placeholder={__('Select special pages...')}
              onChange={(selected) => {
                const val = selected || [];
                setDisplaySpecialPages(val);
                saveMeta(metaKeys.displaySpecialPages, val);
              }}
            />
          </div>
        )}

        <p style={{ margin: '8px 0 4px', fontSize: '12px', color: '#757575' }}>{__('Specific Pages')}</p>
        <AsyncSelect
          isMulti
          isClearable
          cacheOptions
          loadOptions={fetchPages}
          value={displayCustomPages}
          styles={selectStyles}
          placeholder={__('Search pages...')}
          noOptionsMessage={({ inputValue }) => inputValue ? __('No pages found') : __('Type to search')}
          onChange={(selected) => {
            const val = selected || [];
            setDisplayCustomPages(val);
            saveMeta(metaKeys.displayCustomPages, val);
          }}
        />
      </PanelBody>

      {/* Exclude From */}
      <PanelBody title={__('Exclude From')} initialOpen={false}>
        <Select
          isMulti
          isClearable
          options={displayOnOptions}
          value={notDisplayOn}
          styles={selectStyles}
          placeholder={__('Select exclusions...')}
          onChange={(selected) => {
            const val = selected || [];
            setNotDisplayOn(val);
            saveMeta(metaKeys.notDisplayOn, val);
            if (!val.some(o => o.value === 'special_pages')) {
              setNotDisplaySpecialPages([]);
              saveMeta(metaKeys.notDisplaySpecialPages, []);
            }
          }}
        />

        {hasSpecialNotDisplay && (
          <div style={{ marginTop: '8px' }}>
            <Select
              isMulti
              isClearable
              options={specialPagesOptions}
              value={notDisplaySpecialPages}
              styles={selectStyles}
              placeholder={__('Select special pages to exclude...')}
              onChange={(selected) => {
                const val = selected || [];
                setNotDisplaySpecialPages(val);
                saveMeta(metaKeys.notDisplaySpecialPages, val);
              }}
            />
          </div>
        )}

        <p style={{ margin: '8px 0 4px', fontSize: '12px', color: '#757575' }}>{__('Specific Pages')}</p>
        <AsyncSelect
          isMulti
          isClearable
          cacheOptions
          loadOptions={fetchPages}
          value={notDisplayCustomPages}
          styles={selectStyles}
          placeholder={__('Search pages to exclude...')}
          noOptionsMessage={({ inputValue }) => inputValue ? __('No pages found') : __('Type to search')}
          onChange={(selected) => {
            const val = selected || [];
            setNotDisplayCustomPages(val);
            saveMeta(metaKeys.notDisplayCustomPages, val);
          }}
        />
      </PanelBody>

      {/* User Roles */}
      <PanelBody title={__('User Roles')} initialOpen={false}>
        <Select
          isMulti
          isClearable
          options={userRolesOptions}
          value={displayUserRoles}
          styles={selectStyles}
          placeholder={__('All users (no restriction)...')}
          onChange={(selected) => {
            const val = selected || [];
            setDisplayUserRoles(val);
            saveMeta(metaKeys.userRoles, val);
          }}
        />
      </PanelBody>

    </PluginSidebar>
  );
};

export default WowDevsThemeBuilder;

registerPlugin('wowdevs-theme-builder', {
  icon: (
    <img src={skyIcon} alt="Sky Icon" style={{ width: '32px', height: '32px', borderRadius: '5px' }} />
  ),
  render: WowDevsThemeBuilder,
});
