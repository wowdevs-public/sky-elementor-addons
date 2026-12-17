import React, { useState, useEffect, useRef } from 'react';
import { __ } from "@wordpress/i18n";
import axios from 'axios';
import Swal from 'sweetalert2';
import PageHeader from './includes/PageHeader';
import Icon from "./includes/Icons";
import Switch from "react-switch";
import { ICON_TILE, SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./includes/theme";


const Toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
});

const post = (body) =>
  fetch(window.ajaxurl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: new URLSearchParams(body).toString(),
  }).then((res) => res.json());

const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i ? 1 : 0)} ${sizes[i]}`;
};

const formatDate = (timestamp) => {
  if (!timestamp) return '—';
  return new Date(timestamp * 1000).toLocaleString();
};


const Stat = ({ label, size, url }) => {
  const inner = (
    <>
      <span className="text-xs font-medium text-gray-400 dark:text-gray-500">{label}</span>
      <span className="mt-1 text-lg font-bold text-gray-800 dark:text-gray-100">{size}</span>
    </>
  );

  const cls = "flex flex-col rounded-lg bg-gray-50 dark:bg-gray-800 px-3 py-3";

  return url
    ? <a href={url} target="_blank" rel="noreferrer" className={`${cls} hover:bg-gray-100 dark:hover:bg-gray-700`}>{inner}</a>
    : <div className={cls}>{inner}</div>;
};

const EVENT_META = {
  generated:      { label: 'Bundle Generated',  cls: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
  failed:         { label: 'Bundle Failed',     cls: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' },
  cleared:        { label: 'Bundle Cleared',     cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
  pro_activated:  { label: 'Pro Activated',      cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' },
  pro_deactivated:{ label: 'Pro Deactivated',    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300' },
};

const FAILURE_MESSAGES = {
  upload_unwritable: __('The uploads directory is not writable. The plugin-shipped combined assets are being served as a safe fallback.', 'sky-elementor-addons'),
  minify_failed:     __('Bundle minification failed. The plugin-shipped combined assets are being served as a safe fallback.', 'sky-elementor-addons'),
  no_files:          __('Bundle files are missing on disk after the build. The plugin-shipped combined assets are being served as a safe fallback.', 'sky-elementor-addons'),
  unknown:           __('The optimized bundle could not be generated. The plugin-shipped combined assets are being served as a safe fallback.', 'sky-elementor-addons'),
};

const PHASE_LABELS = {
  queued:         __('Queued…', 'sky-elementor-addons'),
  collecting:     __('Scanning active widgets…', 'sky-elementor-addons'),
  minify_css:     __('Minifying styles…', 'sky-elementor-addons'),
  minify_css_rtl: __('Minifying RTL styles…', 'sky-elementor-addons'),
  minify_js:      __('Minifying scripts…', 'sky-elementor-addons'),
  verifying:      __('Verifying output…', 'sky-elementor-addons'),
  done:           __('Done', 'sky-elementor-addons'),
  failed:         __('Failed', 'sky-elementor-addons'),
  idle:           __('Idle', 'sky-elementor-addons'),
};

const POLL_INTERVAL_MS = 1500;
const STALE_AFTER_MS = 30000; // 30s with no progress update → show "may be slow" hint

const TRIGGER_LABELS = {
  manual:                'Manual',
  widgets_changed:       'Widgets Changed',
  auto_cron:             'Auto (24 h)',
  elementor_cache_clear: 'Elementor Cache Clear',
  activation_hook:       'Plugin Activated',
  deactivation_hook:     'Plugin Deactivated',
};

// 3 asset delivery modes
const ASSET_MODES = [
  {
    value: 'generated',
    icon: "magicWandSparkles",
    iconClass: 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-400',
    label: __('Auto Optimize', 'sky-elementor-addons'),
    badge: __('Recommended', 'sky-elementor-addons'),
    badgeCls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300',
    desc: __('Smallest possible size — built from your active widgets only. Auto-rebuilds when your widget set changes.', 'sky-elementor-addons'),
  },
  {
    value: 'full',
    icon: "boxOpen",
    iconClass: 'bg-sky-100 dark:bg-sky-900 text-sky-600 dark:text-sky-400',
    label: __('Plugin Bundle', 'sky-elementor-addons'),
    badge: null,
    desc: __('Pre-built bundle shipped with the plugin. Works instantly, no setup needed. Loads all widgets.', 'sky-elementor-addons'),
  },
  {
    value: 'per-widget',
    icon: "tableCellsLarge",
    iconClass: 'bg-emerald-100 dark:bg-emerald-900 text-emerald-600 dark:text-emerald-400',
    label: __('Per Widget', 'sky-elementor-addons'),
    badge: null,
    desc: __('Each widget loads its own files only when it appears on the page.', 'sky-elementor-addons'),
  },
];

const Advanced = () => {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [assetMode, setAssetMode] = useState('per-widget');
  const [bundle, setBundle] = useState(null);
  const [fullBundle, setFullBundle] = useState(null);
  const [optimizerLog, setOptimizerLog] = useState([]);
  const [optimizerStatus, setOptimizerStatus] = useState(null);
  const [dismissing, setDismissing] = useState(false);
  const [bundleTab, setBundleTab] = useState('insights');
  const [writeError, setWriteError] = useState(false);
  const [progress, setProgress] = useState(null);
  const [advancedFeatures, setAdvancedFeatures] = useState([]);
  const [featuresLoading, setFeaturesLoading] = useState(true);
  const [featureBusy, setFeatureBusy] = useState(null);
  const [usageTracking, setUsageTracking] = useState(!!SkyAddonsConfig?.usage_tracking);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const pollRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const response = await axios.post(window.ajaxurl, new URLSearchParams({
          action: 'sky_addons_get_settings',
          action_type: 'asset_manager',
          _wpnonce: SkyAddonsConfig.nonce,
        }));

        if (response?.data?.success) {
          const data = response.data.data || {};
          const mode = data['asset_manager'] || 'per-widget';
          setAssetMode(mode);
          setBundle(data.bundle || null);
          setFullBundle(data.full_bundle || null);
          setOptimizerLog(data.optimizer_log || []);
          setWriteError(data.bundle?.write_error ?? false);
          setOptimizerStatus(data.optimizer_status || null);

          // If a runner was active before the dashboard mounted, latch onto it.
          if (mode === 'generated' && data.progress && (data.progress.state === 'queued' || data.progress.state === 'running')) {
            setProgress(data.progress);
            setRegenerating(true);
            startPolling();
          }
        }
      } catch (error) {
        console.error('Error fetching Advanced settings:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Hoisted function declarations so the initial useEffect can call startPolling
  // before the polling helpers are textually defined.

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  function startPolling() {
    stopPolling();
    pollRef.current = setInterval(pollOnce, POLL_INTERVAL_MS);
  }

  async function pollOnce() {
    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'regenerate_status',
        _wpnonce: SkyAddonsConfig.nonce,
      });

      if (!data?.success) return;

      const payload = data.data || {};
      const p = payload.progress || null;

      setProgress(p);

      if (payload.bundle) setBundle(payload.bundle);
      if (payload.optimizer_log) setOptimizerLog(payload.optimizer_log);
      setOptimizerStatus(payload.optimizer_status ?? null);
      if (typeof payload.write_error === 'boolean') setWriteError(payload.write_error);

      if (!p) {
        stopPolling();
        setRegenerating(false);
        return;
      }

      if (p.state === 'done') {
        stopPolling();
        setRegenerating(false);
        Toast.fire({ icon: 'success', title: __('Bundle Regenerated.', 'sky-elementor-addons'), text: __('The combined asset bundle has been rebuilt.', 'sky-elementor-addons') });
      } else if (p.state === 'failed') {
        stopPolling();
        setRegenerating(false);
        const reason = p.reason || 'unknown';
        Swal.fire({
          icon: 'error',
          title: __('Regeneration Failed.', 'sky-elementor-addons'),
          text: FAILURE_MESSAGES[reason] || FAILURE_MESSAGES.unknown,
        });
      } else if (p.state === 'idle') {
        stopPolling();
        setRegenerating(false);
      }
    } catch (error) {
      // Transient poll errors are ignored — keep polling.
    }
  }

  // Cleanup the polling interval if the component unmounts mid-run.
  useEffect(() => () => stopPolling(), []);

  useEffect(() => {
    (async () => {
      try {
        const response = await axios.post(window.ajaxurl, new URLSearchParams({
          action: 'sky_addons_get_settings',
          action_type: 'advanced_features',
          _wpnonce: SkyAddonsConfig.nonce,
        }));
        if (response?.data?.success) {
          setAdvancedFeatures(Array.isArray(response.data.data) ? response.data.data : []);
        }
      } catch (e) {
        // silent
      } finally {
        setFeaturesLoading(false);
      }
    })();
  }, []);

  const handleFeatureToggle = async (feature) => {
    if (feature.feature_type === 'pro' && !SkyAddonsConfig?.pro_init) {
      Swal.fire({ icon: 'warning', title: __('Pro Feature', 'sky-elementor-addons'), text: __('This is a Pro feature. Please activate Pro to use it.', 'sky-elementor-addons') });
      return;
    }
    const next = feature.value !== 'on';
    setAdvancedFeatures((prev) => prev.map((f) => f.name === feature.name ? { ...f, value: next ? 'on' : 'off' } : f));
    setFeatureBusy(feature.name);
    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'advanced_features',
        _wpnonce: SkyAddonsConfig.nonce,
        feature: feature.name,
        value: next ? 'on' : 'off',
      });
      if (data?.success) {
        Toast.fire({ icon: 'success', title: data?.data?.title, text: data?.data?.msg });
      } else {
        setAdvancedFeatures((prev) => prev.map((f) => f.name === feature.name ? { ...f, value: next ? 'off' : 'on' } : f));
        Swal.fire({ icon: 'error', title: data?.data?.title || __('Error', 'sky-elementor-addons'), text: data?.data?.msg });
      }
    } catch (e) {
      setAdvancedFeatures((prev) => prev.map((f) => f.name === feature.name ? { ...f, value: next ? 'off' : 'on' } : f));
      Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('An error occurred while saving.', 'sky-elementor-addons') });
    } finally {
      setFeatureBusy(null);
    }
  };

  const handleTrackingToggle = async () => {
    const next = !usageTracking;
    setUsageTracking(next);
    setTrackingBusy(true);
    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'usage_tracking',
        _wpnonce: SkyAddonsConfig.nonce,
        value: next ? 'on' : 'off',
      });
      if (!data?.success) throw new Error();
      SkyAddonsConfig.usage_tracking = next;
      Toast.fire({ icon: 'success', title: data?.data?.title, text: data?.data?.msg });
    } catch (e) {
      setUsageTracking(!next);
      Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('An error occurred while saving.', 'sky-elementor-addons') });
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleModeChange = async (mode) => {
    if (mode === assetMode || busy) return;
    const prev = assetMode;
    setAssetMode(mode);
    setBusy(true);

    Swal.fire({ title: __('Saving...', 'sky-elementor-addons'), allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'asset_manager',
        _wpnonce: SkyAddonsConfig.nonce,
        'asset_manager': mode,
      });

      Swal.close();

      if (data?.success) {
        if (data?.data?.bundle) setBundle(data.data.bundle);
        if (data?.data?.optimizer_log) setOptimizerLog(data.data.optimizer_log);
        setWriteError(data?.data?.write_error ?? false);
        setOptimizerStatus(data?.data?.optimizer_status ?? null);
        const isWarning = data?.data?.status === 'warning';
        Toast.fire({ icon: isWarning ? 'warning' : 'success', title: data?.data?.title, text: data?.data?.msg });

        if (mode === 'generated' && data?.data?.progress) {
          // Auto Optimize: bundle generation queued — start polling.
          setProgress(data.data.progress);
          setRegenerating(true);
          startPolling();
        } else {
          // Full Bundle or Per Widget: no generation, clear any in-flight state.
          setProgress(null);
          setRegenerating(false);
          stopPolling();
        }
      } else {
        setAssetMode(prev);
        Swal.fire({ icon: 'error', title: data?.data?.title || __('Error', 'sky-elementor-addons'), text: data?.data?.msg });
      }
    } catch (error) {
      setAssetMode(prev);
      Swal.close();
      Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('An error occurred while saving.', 'sky-elementor-addons') });
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    setProgress({ state: 'queued', phase: 'queued', percent: 0, updated: Math.floor(Date.now() / 1000) });

    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'regenerate_assets',
        _wpnonce: SkyAddonsConfig.nonce,
      });

      if (!data?.success || (data?.data?.status !== 'queued' && data?.data?.status !== 'success')) {
        // Dispatcher refused (writable error, asset manager off, optimizer missing).
        setRegenerating(false);
        setProgress(null);
        if (data?.data?.write_error) setWriteError(true);
        if (data?.data?.optimizer_status) setOptimizerStatus(data.data.optimizer_status);
        if (data?.data?.bundle) setBundle(data.data.bundle);
        if (data?.data?.optimizer_log) setOptimizerLog(data.data.optimizer_log);
        Swal.fire({ icon: 'error', title: data?.data?.title || __('Error', 'sky-elementor-addons'), text: data?.data?.msg });
        return;
      }

      // Dispatch accepted (or another runner is already active). Latch onto it.
      if (data?.data?.progress) setProgress(data.data.progress);
      if (data?.data?.bundle) setBundle(data.data.bundle);
      if (data?.data?.optimizer_log) setOptimizerLog(data.data.optimizer_log);
      setOptimizerStatus(data?.data?.optimizer_status ?? null);

      startPolling();
    } catch (error) {
      setRegenerating(false);
      setProgress(null);
      Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('An error occurred while regenerating.', 'sky-elementor-addons') });
    }
  };

  const handleDismissStatus = async () => {
    setDismissing(true);

    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'dismiss_optimizer_status',
        _wpnonce: SkyAddonsConfig.nonce,
      });

      if (data?.success) {
        setOptimizerStatus(null);
        Toast.fire({ icon: 'success', title: data?.data?.title, text: data?.data?.msg });
      } else {
        Swal.fire({ icon: 'error', title: data?.data?.title || __('Error', 'sky-elementor-addons'), text: data?.data?.msg });
      }
    } catch (error) {
      Swal.fire({ icon: 'error', title: __('Error', 'sky-elementor-addons'), text: __('An error occurred while dismissing the warning.', 'sky-elementor-addons') });
    } finally {
      setDismissing(false);
    }
  };


  return (
    <div className="mt-10 pt-6">
      <div className="mb-12 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 shadow-sm">
        <PageHeader
          title="Advanced"
          desc="Configure how Sky Addons loads assets and which site features are active." />

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              <section>
                <h5 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                  {__('Performance', 'sky-elementor-addons')}
                </h5>
                <div className="flex flex-col gap-4">

                  {/* 3-mode Asset Manager selector */}
                  <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 dark:bg-gray-800 text-indigo-600">
                        <Icon name="bolt" className="h-4 w-4" />
                      </div>
                      <div>
                        <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100">{__('Asset Manager', 'sky-elementor-addons')}</h6>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{__('Choose how Sky Addons loads its CSS and JavaScript files.', 'sky-elementor-addons')}</p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      {ASSET_MODES.map((m) => {
                        const active = assetMode === m.value;
                        return (
                          <button
                            key={m.value}
                            type="button"
                            disabled={busy}
                            onClick={() => handleModeChange(m.value)}
                            className={`group relative cursor-pointer text-left rounded-2xl p-5 transition-all duration-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed overflow-hidden ${
                              active
                                ? 'bg-gradient-to-br from-indigo-500 to-indigo-700 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/40'
                                : 'bg-white dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-lg hover:-translate-y-0.5'
                            }`}
                          >
                            {/* Subtle radial glow on active */}
                            {active && (
                              <span className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
                            )}

                            {/* Radio dot — always visible, signals selectability */}
                            <span className={`absolute top-4 right-4 flex h-4 w-4 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                              active
                                ? 'border-white bg-white'
                                : 'border-gray-300 dark:border-gray-600 group-hover:border-indigo-400 dark:group-hover:border-indigo-500'
                            }`}>
                              {active && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                            </span>

                            {/* Icon */}
                            <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-200 ${
                              active ? 'bg-white/20' : m.iconClass
                            }`}>
                              <Icon name={m.icon} className={`h-4 w-4 ${active ? 'text-white' : ''}`} />
                            </div>

                            {/* Label + badge */}
                            <div className="flex items-center gap-2 mb-1.5">
                              <span className={`text-sm font-bold tracking-tight ${active ? 'text-white' : 'text-gray-800 dark:text-gray-100'}`}>
                                {m.label}
                              </span>
                              {m.badge && (
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  active ? 'bg-white/25 text-white' : m.badgeCls
                                }`}>
                                  {m.badge}
                                </span>
                              )}
                            </div>

                            <p className={`text-xs leading-relaxed ${active ? 'text-indigo-100' : 'text-gray-400 dark:text-gray-400'}`}>
                              {m.desc}
                            </p>

                            {/* KB stats */}
                            {m.value === 'generated' && bundle?.total_bytes > 0 && (
                              <div className={`mt-4 pt-3 border-t flex gap-3 text-xs ${active ? 'border-white/20' : 'border-gray-100 dark:border-gray-700'}`}>
                                <span className={active ? 'text-indigo-200' : 'text-gray-400'}>
                                  CSS: <strong className={active ? 'text-white' : 'text-gray-700 dark:text-gray-300'}>{formatBytes(bundle.files?.css?.bytes)}</strong>
                                </span>
                                <span className={active ? 'text-indigo-200' : 'text-gray-400'}>
                                  JS: <strong className={active ? 'text-white' : 'text-gray-700 dark:text-gray-300'}>{formatBytes(bundle.files?.js?.bytes)}</strong>
                                </span>
                              </div>
                            )}
                            {m.value === 'full' && fullBundle?.total_bytes > 0 && (
                              <div className={`mt-4 pt-3 border-t flex gap-3 text-xs ${active ? 'border-white/20' : 'border-gray-100 dark:border-gray-700'}`}>
                                <span className={active ? 'text-indigo-200' : 'text-gray-400'}>
                                  CSS: <strong className={active ? 'text-white' : 'text-gray-700 dark:text-gray-300'}>{formatBytes(fullBundle.css_bytes)}</strong>
                                </span>
                                <span className={active ? 'text-indigo-200' : 'text-gray-400'}>
                                  JS: <strong className={active ? 'text-white' : 'text-gray-700 dark:text-gray-300'}>{formatBytes(fullBundle.js_bytes)}</strong>
                                </span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Regenerate row — inline, only in Auto Optimize mode */}
                  {assetMode === 'generated' && (
                    <div className="flex items-center justify-between gap-4 px-1">
                      <p className="text-sm text-gray-400 dark:text-gray-500">
                        {__('Rebuild after changing active widgets or updating the plugin.', 'sky-elementor-addons')}
                      </p>
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        disabled={regenerating}
                        className="shrink-0 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none"
                      >
                        <Icon name="arrowsRotate" className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />
                        {__('Regenerate', 'sky-elementor-addons')}
                      </button>
                    </div>
                  )}

                  {/* Fresh install nudge — no bundle yet */}
                  {assetMode === 'generated' && !regenerating && (!bundle?.files || Object.keys(bundle.files).length === 0) && !writeError && !optimizerStatus?.failed && (
                    <div className="rounded-xl border-2 border-dashed border-indigo-200 dark:border-indigo-800 p-6 text-center">
                      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                        {__('No bundle generated yet. Build your first optimized bundle now.', 'sky-elementor-addons')}
                      </p>
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none"
                      >
                        <Icon name="arrowsRotate" className="h-4 w-4" />
                        {__('Generate Bundle', 'sky-elementor-addons')}
                      </button>
                    </div>
                  )}

                  {assetMode === 'generated' && progress && (progress.state === 'queued' || progress.state === 'running') && (
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/40 p-5">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Icon name="arrowsRotate" className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                          <span className="text-sm font-medium text-indigo-800 dark:text-indigo-200">
                            {PHASE_LABELS[progress.phase] || progress.phase}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
                          {progress.percent}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-indigo-100 dark:bg-indigo-900 overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300 ease-out"
                          style={{ width: `${Math.max(2, Math.min(100, progress.percent || 0))}%` }}
                        />
                      </div>
                      {progress.updated && (Date.now() / 1000 - progress.updated) > STALE_AFTER_MS / 1000 && (
                        <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
                          {__('Server is taking longer than expected. The build will continue in the background — feel free to leave this page.', 'sky-elementor-addons')}
                        </p>
                      )}
                    </div>
                  )}

                  {assetMode === 'generated' && (bundle?.files && Object.keys(bundle.files).length > 0 || writeError || optimizerStatus?.failed) && (
                    <div className="rounded-xl border border-gray-200 dark:border-gray-700">
                      {/* Tab bar */}
                      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 px-5 pt-4">
                        <div className="flex gap-1">
                          {['insights', 'log'].map((tab) => (
                            <button
                              key={tab}
                              type="button"
                              onClick={() => setBundleTab(tab)}
                              className={`px-3 py-1.5 text-sm font-medium rounded-t-md transition-colors focus:outline-none ${
                                bundleTab === tab
                                  ? 'border border-b-white dark:border-gray-700 dark:border-b-gray-900 bg-white dark:bg-gray-900 text-indigo-600 dark:text-indigo-400 -mb-px'
                                  : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                              }`}
                            >
                              {tab === 'insights' ? __('Insights', 'sky-elementor-addons') : __('History', 'sky-elementor-addons')}
                              {tab === 'log' && optimizerLog.length > 0 && (
                                <span className="ml-1.5 rounded-full bg-indigo-100 dark:bg-indigo-900 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                                  {optimizerLog.length}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                        <span className="text-xs text-gray-400 dark:text-gray-500 pb-2">
                          {__('Generated', 'sky-elementor-addons')}: {formatDate(bundle.generated)}
                        </span>
                      </div>

                      <div className="p-5">
                        {writeError && (
                          <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950 px-4 py-3">
                            <svg className="mt-0.5 h-4 w-4 shrink-0 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
                            </svg>
                            <div>
                              <p className="text-sm font-medium text-red-700 dark:text-red-400">
                                {__('Upload directory is not writable', 'sky-elementor-addons')}
                              </p>
                              <p className="mt-0.5 text-xs text-red-600 dark:text-red-500">
                                {__('Bundle generation skipped — per-widget loading is active. Fix write permissions on your server\'s uploads directory, then regenerate.', 'sky-elementor-addons')}
                              </p>
                            </div>
                          </div>
                        )}

                        {optimizerStatus?.failed && (
                          <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950 px-4 py-3">
                            <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                            </svg>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                                  {__('Last bundle build failed', 'sky-elementor-addons')}
                                </p>
                                <button
                                  type="button"
                                  onClick={handleDismissStatus}
                                  disabled={dismissing}
                                  className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 disabled:opacity-60 focus:outline-none"
                                >
                                  {dismissing ? __('Dismissing…', 'sky-elementor-addons') : __('Dismiss', 'sky-elementor-addons')}
                                </button>
                              </div>
                              <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
                                {FAILURE_MESSAGES[optimizerStatus.reason] || FAILURE_MESSAGES.unknown}
                              </p>
                              {optimizerStatus.message && (
                                <p className="mt-1 break-all rounded bg-amber-100/60 dark:bg-amber-900/40 px-2 py-1 font-mono text-[11px] text-amber-800 dark:text-amber-300">
                                  {optimizerStatus.message}
                                </p>
                              )}
                              {optimizerStatus.time && (
                                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-500">
                                  {__('Recorded', 'sky-elementor-addons')}: {formatDate(optimizerStatus.time)}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {bundleTab === 'insights' && (
                          <>
                            <div className="mb-4">
                              <span className="text-xs font-medium text-gray-400 dark:text-gray-500">
                                {__('Location', 'sky-elementor-addons')}
                              </span>
                              <div className="mt-1 rounded-lg bg-gray-50 dark:bg-gray-800 px-3 py-2 text-xs font-mono text-gray-600 dark:text-gray-300 break-all">
                                {bundle.location}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              <Stat label={__('Styles', 'sky-elementor-addons')} size={formatBytes(bundle.files.css?.bytes)} url={bundle.files.css?.url} />
                              <Stat label={__('Styles (RTL)', 'sky-elementor-addons')} size={formatBytes(bundle.files.css_rtl?.bytes)} url={bundle.files.css_rtl?.url} />
                              <Stat label={__('Scripts', 'sky-elementor-addons')} size={formatBytes(bundle.files.js?.bytes)} url={bundle.files.js?.url} />
                              <Stat label={__('Total', 'sky-elementor-addons')} size={formatBytes(bundle.total_bytes)} />
                            </div>
                            {fullBundle?.total_bytes > 0 && bundle.total_bytes > 0 && fullBundle.total_bytes > bundle.total_bytes && (
                              <div className="mt-3 flex items-center gap-2 rounded-lg bg-green-50 dark:bg-green-950/40 border border-green-100 dark:border-green-900 px-3 py-2 text-xs text-green-700 dark:text-green-400">
                                <svg className="h-3.5 w-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                                </svg>
                                <span>
                                  {__('Saving', 'sky-elementor-addons')}{' '}
                                  <strong>{formatBytes(fullBundle.total_bytes - bundle.total_bytes)}</strong>
                                  {' '}{__('vs Plugin Bundle', 'sky-elementor-addons')}{' '}
                                  <span className="opacity-70">({Math.round((fullBundle.total_bytes - bundle.total_bytes) / fullBundle.total_bytes * 100)}% {__('smaller', 'sky-elementor-addons')})</span>
                                </span>
                              </div>
                            )}
                          </>
                        )}

                        {bundleTab === 'log' && (
                          <div className="rounded-lg overflow-hidden" style={{ background: '#0d1117' }}>
                            {/* Terminal title bar */}
                            <div className="flex items-center gap-1.5 px-4 py-2.5 border-b" style={{ background: '#161b22', borderColor: '#30363d' }}>
                              <span className="h-4 w-4 rounded-full" style={{ background: '#ff5f57' }} />
                              <span className="h-4 w-4 rounded-full" style={{ background: '#febc2e' }} />
                              <span className="h-4 w-4 rounded-full" style={{ background: '#28c840' }} />
                              <span className="ml-3 font-mono text-xs" style={{ color: '#8b949e' }}>sky-addons — bundle-log</span>
                            </div>
                            {/* Terminal body */}
                            <div className="p-4 font-mono text-xs max-h-64 overflow-y-auto space-y-1.5">
                              {optimizerLog.length === 0 ? (
                                <div className="flex items-center gap-2" style={{ color: '#8b949e' }}>
                                  <span style={{ color: '#3fb950' }}>❯</span>
                                  <span>no events recorded</span>
                                  <span className="inline-block w-1.5 h-3.5 animate-pulse ml-0.5" style={{ background: '#3fb950' }} />
                                </div>
                              ) : (
                                <>
                                  {optimizerLog.map((entry, i) => {
                                    const EVENT_COLORS = {
                                      generated:        '#3fb950',
                                      failed:           '#f85149',
                                      cleared:          '#8b949e',
                                      pro_activated:    '#58a6ff',
                                      pro_deactivated:  '#d29922',
                                    };
                                    const eventColor = EVENT_COLORS[entry.event] || '#8b949e';
                                    const d = entry.time ? new Date(entry.time * 1000) : null;
                                    const ts = d
                                      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
                                      : '----:--:-- --:--:--';
                                    const eventLabel = (EVENT_META[entry.event]?.label) || entry.event;
                                    const trigger = TRIGGER_LABELS[entry.trigger] || entry.trigger;
                                    return (
                                      <div key={i} className="flex items-baseline gap-2 leading-5">
                                        <span className="shrink-0" style={{ color: '#3fb950' }}>❯</span>
                                        <span className="shrink-0" style={{ color: '#484f58' }}>[{ts}]</span>
                                        <span className="shrink-0 font-semibold" style={{ color: eventColor }}>{eventLabel}</span>
                                        <span style={{ color: '#30363d' }}>·</span>
                                        <span style={{ color: '#6e7681' }}>via {trigger}</span>
                                      </div>
                                    );
                                  })}
                                  <div className="flex items-center gap-2 pt-1">
                                    <span style={{ color: '#3fb950' }}>❯</span>
                                    <span className="inline-block w-1.5 h-3.5 animate-pulse" style={{ background: '#3fb950' }} />
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <section>
                <h5 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                  {__('Features', 'sky-elementor-addons')}
                </h5>
                {featuresLoading ? (
                  <div className="flex justify-center items-center h-24">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {advancedFeatures.map((feature) => {
                      const isActive = feature.value === 'on';
                      const locked = feature.feature_type === 'pro' && !SkyAddonsConfig?.pro_init;
                      const isBusy = featureBusy === feature.name;
                      return (
                        <div key={feature.name} className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                          <div className="flex items-start gap-4">
                            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-4xl ${ICON_TILE}`}>
                              <i className={`sky-icon-${feature.name}`}></i>
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                {feature.demo_url ? (
                                  <a href={feature.demo_url} target="_blank" rel="noreferrer" className="group flex items-center gap-1.5" title={__('View Demo', 'sky-elementor-addons')}>
                                    <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100 group-hover:text-[#8441A4] transition-colors">
                                      {feature.label}
                                    </h6>
                                    <Icon name="arrowUpRightFromSquare" className="h-4 w-4 text-gray-400 group-hover:text-[#8441A4] transition-colors" />
                                  </a>
                                ) : (
                                  <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100">{feature.label}</h6>
                                )}
                                {feature.feature_type === 'pro' && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                                    {__('Pro', 'sky-elementor-addons')}
                                  </span>
                                )}
                              </div>
                              {feature.desc && (
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-2xl">{feature.desc}</p>
                              )}
                            </div>
                          </div>
                          {/* Same react-switch as every other tab. This was a
                              hand-rolled Tailwind toggle in sky-600, so the Advanced
                              tab was the only screen with a different switch shape
                              AND a different brand colour. */}
                          <div className={`shrink-0 ${(isBusy || locked) ? 'opacity-50 cursor-not-allowed' : ''}`}>
                            <Switch
                              checked={!locked && isActive}
                              onChange={() => handleFeatureToggle(feature)}
                              disabled={isBusy || locked}
                              onColor={SWITCH_ON_COLOR}
                              onHandleColor={SWITCH_ON_HANDLE_COLOR}
                              handleDiameter={30}
                              uncheckedIcon={false}
                              checkedIcon={false}
                              boxShadow="0px 1px 5px rgba(0, 0, 0, 0.6)"
                              height={18}
                              width={48}
                              className="react-switch"
                              aria-label={feature.label}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section>
                <h5 className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-400 dark:text-gray-500">
                  {__('Privacy', 'sky-elementor-addons')}
                </h5>
                <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                  <div>
                    <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100">{__('Share Usage Data', 'sky-elementor-addons')}</h6>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-2xl">
                      {__('Off by default. When on, this site sends a report to wowDevs once a month: the site admin email address, the site URL, the Sky Addons, WordPress and PHP versions, the site language, whether it is a multisite, the name and version of the active theme, and the name, version and file name of the active plugins. We may email you about Sky Addons.', 'sky-elementor-addons')}{' '}
                      <a href="https://wowdevs.com/privacy-policy/" target="_blank" rel="noreferrer" className="underline">{__('Privacy Policy', 'sky-elementor-addons')}</a>
                    </p>
                  </div>
                  <div className={`shrink-0 ${trackingBusy ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    <Switch
                      checked={usageTracking}
                      onChange={handleTrackingToggle}
                      disabled={trackingBusy}
                      onColor={SWITCH_ON_COLOR}
                      onHandleColor={SWITCH_ON_HANDLE_COLOR}
                      handleDiameter={30}
                      uncheckedIcon={false}
                      checkedIcon={false}
                      boxShadow="0px 1px 5px rgba(0, 0, 0, 0.6)"
                      height={18}
                      width={48}
                      className="react-switch"
                      aria-label={__('Share Usage Data', 'sky-elementor-addons')}
                    />
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Advanced;
