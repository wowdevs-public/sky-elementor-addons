import React, { useEffect, useState } from 'react';
import { __, sprintf } from '@wordpress/i18n';
import Swal from 'sweetalert2';
import Switch from 'react-switch';

import Icon from '../components/includes/Icons';
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from '../components/includes/theme';
import { getWhiteLabel, saveWhiteLabel, resetWhiteLabel } from './api';
import CardHeader from './components/CardHeader';
import ActionFooter from './components/ActionFooter';
import BenefitList from './components/BenefitList';
import MediaField from './components/MediaField';
import LicensePanelField from './components/LicensePanelField';
import RecoveryNote from './components/RecoveryNote';
import BrandPreview from './components/BrandPreview';
import StatusCard from './components/StatusCard';

const DEFAULT_TITLE = 'Sky Addons';
const TITLE_MAX = 60;

const EMPTY_SETTINGS = {
  enabled: false,
  title: '',
  menu_icon_id: 0,
  logo_id: 0,
  license_panel: 'show',
  hide_for_owner: false,
  hide_plugin: false,
  owner_id: 0,
};

const SectionHeading = ({ step, title, desc }) => (
  <div className="mb-3 flex items-start gap-3">
    <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-purple-600 text-xs font-bold text-white">
      {step}
    </span>
    <div>
      <h5 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h5>
      {desc && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{desc}</p>}
    </div>
  </div>
);

/**
 * White Label — its own card in the License tab, below the license card.
 *
 * License.jsx mounts it only when PHP reports an activated Agency license and an administrator
 * allowed to manage it (SkyAddonsConfig.white_label.available). The check here is a second guard.
 */
const WhiteLabel = () => {
  if (window.SkyAddonsConfig?.white_label?.available !== true) {
    return null;
  }

  return (
    <section
      aria-label={__('White Label', 'sky-elementor-addons')}
      className="relative flex flex-col rounded-xl bg-white text-gray-700 shadow-sm dark:bg-gray-900"
    >
      <WhiteLabelCard />
    </section>
  );
};

const WhiteLabelCard = () => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false); // false | 'save' | 'reset'
  const [form, setForm] = useState(EMPTY_SETTINGS);
  const [saved, setSaved] = useState(EMPTY_SETTINGS);
  const [urls, setUrls] = useState({ menu_icon: '', logo: '' });
  const [meta, setMeta] = useState({ owner_name: '', reset: false, reset_code: '' });

  const apply = (data) => {
    const settings = { ...EMPTY_SETTINGS, ...(data?.settings || {}) };
    setForm(settings);
    setSaved(settings);
    setUrls({ menu_icon: data?.menu_icon_url || '', logo: data?.logo_url || '' });
    setMeta({
      owner_name: data?.owner_name || '',
      reset: !!data?.reset,
      reset_code: data?.reset_code || "define( 'SKY_ADDONS_WHITE_LABEL_RESET', true );",
    });
  };

  const load = () => {
    setLoading(true);
    setLoadError('');
    getWhiteLabel()
      .then(apply)
      .catch((error) => setLoadError(error.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const dirty = Object.keys(EMPTY_SETTINGS).some((key) => form[key] !== saved[key]);
  const hasSavedSettings = Object.keys(EMPTY_SETTINGS).some((key) => key !== 'owner_id' && saved[key] !== EMPTY_SETTINGS[key]);
  const isOn = form.enabled;
  const turningOff = saved.enabled && !form.enabled;
  const hidesSomething = form.hide_plugin || form.license_panel !== 'show';
  const ownerLabel = meta.owner_name || __('you', 'sky-elementor-addons');
  const status = loading || loadError ? null : (saved.enabled && !meta.reset ? 'active' : 'off');

  const handleSave = async () => {
    const hidesMore = form.enabled && (
      (form.hide_plugin && !saved.hide_plugin) ||
      (form.license_panel === 'hide' && saved.license_panel !== 'hide')
    );

    if (form.enabled && form.hide_for_owner && !saved.hide_for_owner) {
      const confirmOwner = await Swal.fire({
        icon: 'warning',
        title: __('Hide from yourself too?', 'sky-elementor-addons'),
        // `text` renders as plain text, so no user value can inject HTML.
        text: sprintf(
          /* translators: %s: wp-config.php line */
          __('After saving, the License panel and these White Label settings disappear for every administrator, including you. The only way to get them back is adding this line to wp-config.php: %s', 'sky-elementor-addons'),
          meta.reset_code
        ),
        showCancelButton: true,
        focusCancel: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6b7280',
        confirmButtonText: __('Hide from me too', 'sky-elementor-addons'),
        cancelButtonText: __('Cancel', 'sky-elementor-addons'),
      });
      if (!confirmOwner.isConfirmed) return;
    } else if (hidesMore) {
      const confirm = await Swal.fire({
        icon: 'warning',
        title: __('Hide from other administrators?', 'sky-elementor-addons'),
        text: sprintf(
          /* translators: %s: owner display name */
          __('Other administrators will no longer see what you hid. %s will still see everything. If you get locked out, follow "Locked out? How to get back in" in the White Label access settings.', 'sky-elementor-addons'),
          meta.owner_name || __('You', 'sky-elementor-addons')
        ),
        showCancelButton: true,
        focusCancel: true,
        confirmButtonColor: '#9333ea',
        cancelButtonColor: '#6b7280',
        confirmButtonText: __('Save', 'sky-elementor-addons'),
        cancelButtonText: __('Cancel', 'sky-elementor-addons'),
      });
      if (!confirm.isConfirmed) return;
    }

    setSaving('save');
    try {
      const data = await saveWhiteLabel(form);
      apply(data);
      await Swal.fire({
        icon: 'success',
        title: form.enabled ? __('White Label saved', 'sky-elementor-addons') : __('White Label turned off', 'sky-elementor-addons'),
        text: __('Reloading to apply the changes...', 'sky-elementor-addons'),
        timer: 1400,
        showConfirmButton: false,
      });
      // The admin menu, Plugins screen and dashboard header are rendered by PHP.
      window.location.reload();
    } catch (error) {
      Swal.fire({ icon: 'error', title: __('Could not save White Label', 'sky-elementor-addons'), text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: __('Reset White Label?', 'sky-elementor-addons'),
      text: __('This turns White Label off, clears the title and images, and shows the plugin and the License panel to every administrator again. Your license is not affected.', 'sky-elementor-addons'),
      showCancelButton: true,
      focusCancel: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6b7280',
      confirmButtonText: __('Reset White Label', 'sky-elementor-addons'),
      cancelButtonText: __('Cancel', 'sky-elementor-addons'),
    });
    if (!confirm.isConfirmed) return;

    setSaving('reset');
    try {
      await resetWhiteLabel();
      await Swal.fire({ icon: 'success', title: __('White Label reset', 'sky-elementor-addons'), timer: 1200, showConfirmButton: false });
      window.location.reload();
    } catch (error) {
      Swal.fire({ icon: 'error', title: __('Could not reset White Label', 'sky-elementor-addons'), text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <CardHeader
      status={status}
      enabled={form.enabled}
      disabled={loading || !!loadError || !!saving}
      onToggle={(checked) => update('enabled', checked)}
    />
  );

  if (loading) {
    return (
      <>
        {header}
        <div className="flex h-32 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-t-2 border-purple-500" />
        </div>
      </>
    );
  }

  if (loadError) {
    return (
      <>
        {header}
        <StatusCard icon="triangleExclamation" title={__('Could not load White Label settings', 'sky-elementor-addons')} desc={loadError}>
          <button
            type="button"
            onClick={load}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            <Icon name="arrowsRotate" className="h-3.5 w-3.5" />
            {__('Try again', 'sky-elementor-addons')}
          </button>
        </StatusCard>
      </>
    );
  }

  const previewTitle = form.title.trim() ? form.title.trim() : DEFAULT_TITLE;

  return (
    <>
      {header}

      <div className="flex flex-col gap-6 p-6">
        {meta.reset && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-900/20 dark:text-amber-300">
            <Icon name="triangleExclamation" className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>
              {__('White Label is switched off by SKY_ADDONS_WHITE_LABEL_RESET in wp-config.php, and these settings are open to every administrator. Change what you need, save, then remove that line to turn White Label back on.', 'sky-elementor-addons')}
            </span>
          </div>
        )}

        {turningOff && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <Icon name="infoCircle" className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
            <span>
              {__('Saving turns White Label off for everyone: stock branding, and the License panel and plugin visible to all administrators. Your title, images and access choices are kept for next time.', 'sky-elementor-addons')}
            </span>
          </p>
        )}

        {!isOn && !turningOff && <BenefitList />}

        {isOn && (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex flex-col gap-8">

              {/* 1. Branding */}
              <section>
                <SectionHeading
                  step="1"
                  title={__('Branding', 'sky-elementor-addons')}
                  desc={__('What your clients see instead of Sky Addons.', 'sky-elementor-addons')}
                />
                <div className="flex flex-col gap-6 rounded-xl border border-gray-200 p-5 dark:border-gray-700">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <label htmlFor="sky-addons-white-label-title" className="text-sm font-medium text-gray-900 dark:text-white">
                        {__('Plugin title', 'sky-elementor-addons')}
                      </label>
                      <span className={`text-xs tabular-nums ${form.title.length >= TITLE_MAX ? 'text-amber-600' : 'text-gray-400'}`}>
                        {form.title.length}/{TITLE_MAX}
                      </span>
                    </div>
                    <input
                      id="sky-addons-white-label-title"
                      type="text"
                      maxLength={TITLE_MAX}
                      value={form.title}
                      placeholder={DEFAULT_TITLE}
                      onChange={(e) => update('title', e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:placeholder-gray-400"
                    />
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {__('Shown in the admin menu, the Plugins screen, the dashboard header and the Elementor widget categories. Leave empty to keep "Sky Addons".', 'sky-elementor-addons')}
                    </p>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <MediaField
                      label={__('Menu icon', 'sky-elementor-addons')}
                      hint={__('A square image (PNG or SVG). Shown at 20 × 20 px in the admin menu.', 'sky-elementor-addons')}
                      imageId={form.menu_icon_id}
                      url={urls.menu_icon}
                      size="thumbnail"
                      onChange={(id, url) => {
                        update('menu_icon_id', id);
                        setUrls((prev) => ({ ...prev, menu_icon: url }));
                      }}
                    />
                    <MediaField
                      label={__('Dashboard logo', 'sky-elementor-addons')}
                      hint={__('Shown next to the title in the dashboard header. A square or wide image works best.', 'sky-elementor-addons')}
                      imageId={form.logo_id}
                      url={urls.logo}
                      size="medium"
                      onChange={(id, url) => {
                        update('logo_id', id);
                        setUrls((prev) => ({ ...prev, logo: url }));
                      }}
                    />
                  </div>
                </div>
              </section>

              {/* 2. Access */}
              <section>
                <SectionHeading
                  step="2"
                  title={__('Access', 'sky-elementor-addons')}
                  desc={sprintf(
                    /* translators: %s: owner display name */
                    __('What other administrators can see. These White Label settings are only visible to %s.', 'sky-elementor-addons'),
                    ownerLabel
                  )}
                />
                <div className="flex flex-col gap-4">
                  <LicensePanelField
                    value={form.license_panel}
                    hideForOwner={form.hide_for_owner}
                    recoveryCode={meta.reset_code}
                    onChange={(value) => setForm((prev) => ({
                      ...prev,
                      license_panel: value,
                      // "Hide from me too" only exists with Hide selected.
                      hide_for_owner: value === 'hide' ? prev.hide_for_owner : false,
                    }))}
                    onHideForOwnerChange={(checked) => update('hide_for_owner', checked)}
                  />

                  <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-700">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <Icon name="eyeSlash" className="mt-1 h-4 w-4 flex-shrink-0 text-gray-400" />
                        <div>
                          <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100">
                            {__('Hide plugin from other administrators', 'sky-elementor-addons')}
                          </h6>
                          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                            {sprintf(
                              /* translators: %s: owner display name */
                              __('Removes the admin menu, the dashboard and the Plugins screen entry for everyone except %s. Widgets keep working on the site.', 'sky-elementor-addons'),
                              ownerLabel
                            )}
                          </p>
                        </div>
                      </div>
                      <Switch
                        checked={form.hide_plugin}
                        onChange={(checked) => update('hide_plugin', checked)}
                        onColor={SWITCH_ON_COLOR}
                        onHandleColor={SWITCH_ON_HANDLE_COLOR}
                        handleDiameter={18}
                        uncheckedIcon={false}
                        checkedIcon={false}
                        boxShadow="0px 1px 4px rgba(0,0,0,0.4)"
                        height={12}
                        width={32}
                        aria-label={__('Hide plugin from other administrators', 'sky-elementor-addons')}
                      />
                    </div>
                  </div>

                  <RecoveryNote code={meta.reset_code} open={hidesSomething || form.hide_for_owner} />
                </div>
              </section>
            </div>

            <aside>
              <BrandPreview title={previewTitle} iconUrl={urls.menu_icon} logoUrl={urls.logo} />
            </aside>
          </div>
        )}
      </div>

      {(dirty || hasSavedSettings) && (
        <ActionFooter
          dirty={dirty}
          saving={saving}
          turningOff={turningOff}
          canReset={hasSavedSettings}
          onReset={handleReset}
          onSave={handleSave}
        />
      )}
    </>
  );
};

export default WhiteLabel;
