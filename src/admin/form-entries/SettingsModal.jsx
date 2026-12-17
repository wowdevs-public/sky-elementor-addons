import React, { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';
import Switch from 'react-switch';

import Icon from '../components/includes/Icons';
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from '../components/includes/theme';
import { getSettings, saveSettings } from './api';
import { BTN, BTN_PRIMARY, INPUT, toast, toastError } from './parts';

const RETENTION = [
  { value: 0, label: __('Keep forever', 'sky-elementor-addons') },
  { value: 30, label: __('30 days', 'sky-elementor-addons') },
  { value: 60, label: __('60 days', 'sky-elementor-addons') },
  { value: 90, label: __('90 days', 'sky-elementor-addons') },
  { value: 180, label: __('180 days', 'sky-elementor-addons') },
  { value: 365, label: __('1 year', 'sky-elementor-addons') },
];

const SettingsModal = ({ onClose }) => {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    getSettings().then(setSettings).catch((e) => setError(e.message));
    if (dialogRef.current) dialogRef.current.focus();

    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async () => {
    setSaving(true);
    try {
      setSettings(await saveSettings(settings));
      toast.fire({ icon: 'success', title: __('Settings saved', 'sky-elementor-addons') });
      onClose();
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100000] flex items-start justify-center p-4 sm:p-12 overflow-y-auto bg-gray-900/60" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={__('Form Entries settings', 'sky-elementor-addons')}
        className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-xl shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="m-0 text-base font-semibold text-gray-900 dark:text-white">{__('Form Entries settings', 'sky-elementor-addons')}</h2>
          <button type="button" className={BTN} onClick={onClose} aria-label={__('Close', 'sky-elementor-addons')}>
            <Icon name="xmark" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {error && <p className="text-sm text-red-600">{error}</p>}
          {!error && !settings && (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-purple-500" />
            </div>
          )}
          {settings && (
            <>
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <span>
                  <span className="block text-sm font-medium text-gray-800 dark:text-gray-100">{__('Store IP address & browser', 'sky-elementor-addons')}</span>
                  <span className="block mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {__('Helps spot spam. Off by default for privacy; applies to new entries only.', 'sky-elementor-addons')}
                  </span>
                </span>
                <Switch
                  checked={!!settings.store_ip}
                  onChange={(checked) => setSettings({ ...settings, store_ip: checked })}
                  onColor={SWITCH_ON_COLOR}
                  onHandleColor={SWITCH_ON_HANDLE_COLOR}
                  handleDiameter={18}
                  uncheckedIcon={false}
                  checkedIcon={false}
                  boxShadow="0px 1px 4px rgba(0,0,0,0.4)"
                  height={12}
                  width={32}
                  className="mt-1 flex-shrink-0"
                  aria-label={__('Store IP address & browser', 'sky-elementor-addons')}
                />
              </label>

              <div>
                <label htmlFor="sky-fe-retention" className="block text-sm font-medium text-gray-800 dark:text-gray-100">
                  {__('Delete entries automatically', 'sky-elementor-addons')}
                </label>
                <p className="m-0 mt-0.5 mb-2 text-xs text-gray-500 dark:text-gray-400">
                  {__('Entries older than this are deleted once a day. Starred entries are always kept.', 'sky-elementor-addons')}
                </p>
                <select
                  id="sky-fe-retention"
                  value={settings.retention_days}
                  onChange={(e) => setSettings({ ...settings, retention_days: parseInt(e.target.value, 10) })}
                  className={INPUT}
                >
                  {RETENTION.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <p className="m-0 flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                <Icon name="infoCircle" className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                {__('Saving can be turned off per form in Elementor: Form Builder → Submissions.', 'sky-elementor-addons')}
              </p>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100 dark:border-gray-800">
          <button type="button" className={BTN} onClick={onClose}>{__('Cancel', 'sky-elementor-addons')}</button>
          <button type="button" className={BTN_PRIMARY} disabled={!settings || saving} onClick={save}>
            {saving && <Icon name="spinner" spin className="h-3.5 w-3.5" />}
            {__('Save', 'sky-elementor-addons')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
