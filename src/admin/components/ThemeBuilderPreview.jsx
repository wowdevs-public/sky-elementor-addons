import React, { useState, useEffect, useRef, useMemo } from 'react';
import { __ } from '@wordpress/i18n';

import { TYPE_META, typeColor } from './includes/themeBuilderOptions';
import Icon from './includes/Icons';

/**
 * Live preview of a Theme Builder template.
 *
 * The iframe loads the template's own front-end URL with `?sky_tb_preview=1`,
 * which PHP answers with Elementor's Canvas — the template alone, no theme
 * chrome and no injected header/footer. Nothing is cached, so what is on screen
 * is the template as it exists right now.
 *
 * Device widths are real widths: the iframe is laid out at 1440/768/375px and
 * then CSS-scaled down to fit the stage, so the page's own media queries fire
 * exactly as they would on that screen. Scaling after layout is the whole
 * point — resizing the iframe element instead would report the stage width to
 * the document and preview the wrong breakpoint.
 */

const DEVICES = [
  { key: 'desktop', icon: 'monitor', width: 1440 },
  { key: 'tablet', icon: 'tablet', width: 768 },
  { key: 'mobile', icon: 'smartphone', width: 375 },
];

const ThemeBuilderPreview = ({ isOpen, layout, onClose }) => {
  const [device, setDevice] = useState('desktop');
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [contentH, setContentH] = useState(0);

  const stageRef = useRef(null);
  const frameRef = useRef(null);

  const config = window.SkyAddonsConfig || {};

  const type = layout?.meta?.wowdevs_theme_builder_type || 'header';
  const typeMeta = TYPE_META[type] || TYPE_META.header;
  const color = typeColor(type);

  // PHP returns an empty string when the user may not edit this template; the
  // fallback keeps the preview working on a site whose REST response predates
  // the field (a cached response, an older Pro build).
  const previewUrl = layout
    ? layout.sky_preview_url
      || `${config.web_url}/?post_type=wowdevs-hooks&p=${layout.id}&sky_tb_preview=1`
    : '';

  const deviceWidth = useMemo(
    () => (DEVICES.find((d) => d.key === device) || DEVICES[0]).width,
    [device]
  );

  // ── Reset per open ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    setDevice('desktop');
    setLoading(true);
    setContentH(0);
  }, [isOpen, layout?.id]);

  // ── Esc closes ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // ── Stage size drives the scale factor ──────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return undefined;
    const el = stageRef.current;
    if (!el) return undefined;

    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStage({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen]);

  // Same origin, so the rendered height is readable — a header template is a
  // 100px strip and should not sit in the middle of a full-height white sheet.
  const measureContent = () => {
    try {
      const doc = frameRef.current?.contentDocument;
      if (!doc) return;
      const h = Math.max(
        doc.body?.scrollHeight || 0,
        doc.documentElement?.scrollHeight || 0
      );
      if (h > 0) setContentH(h);
    } catch (e) {
      // A redirect off-origin makes the document unreadable. Fall back to the
      // full stage height rather than collapsing the frame.
    }
  };

  // Switching device re-runs the page's media queries; the new height is only
  // settled a frame or two later.
  useEffect(() => {
    if (!isOpen || loading) return undefined;
    const t = setTimeout(measureContent, 350);
    return () => clearTimeout(t);
  }, [device, isOpen, loading]);

  const handleLoad = () => {
    setLoading(false);
    measureContent();
    // Late-loading images and fonts change the height after `load`.
    setTimeout(measureContent, 600);
  };

  const reload = () => {
    setLoading(true);
    setContentH(0);
    setReloadKey((k) => k + 1);
  };

  if (!isOpen || !layout) return null;

  const scale = stage.w ? Math.min(1, stage.w / deviceWidth) : 1;
  const maxFrameH = stage.h ? stage.h / scale : 800;
  const frameH = contentH ? Math.min(contentH, maxFrameH) : maxFrameH;

  const deviceLabels = {
    desktop: __('Desktop', 'sky-elementor-addons'),
    tablet: __('Tablet', 'sky-elementor-addons'),
    mobile: __('Mobile', 'sky-elementor-addons'),
  };

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={__('Template preview', 'sky-elementor-addons')}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-[1400px] h-[92vh] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden">

        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-4 px-4 md:px-6 py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0 ${color.tile}`}>
              <Icon name={typeMeta.icon} className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">
                {layout.title?.raw || layout.title?.rendered || __('(no title)', 'sky-elementor-addons')}
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {typeMeta.label} · {deviceLabels[device]} · {deviceWidth}px
              </p>
            </div>
          </div>

          {/* Device switcher */}
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-gray-100 dark:bg-gray-800 rounded-lg flex-shrink-0">
            {DEVICES.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDevice(d.key)}
                title={deviceLabels[d.key]}
                aria-pressed={device === d.key}
                className={`w-8 h-7 flex items-center justify-center rounded-md transition-colors ${device === d.key
                    ? 'bg-white text-purple-600 shadow-sm dark:bg-gray-700 dark:text-purple-400'
                    : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
                  }`}
              >
                <Icon name={d.icon} className="h-4 w-4" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={reload}
              title={__('Reload preview', 'sky-elementor-addons')}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-lg transition-colors"
            >
              <Icon name="arrowsRotate" className="h-4 w-4" />
            </button>
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              title={__('Open in a new tab', 'sky-elementor-addons')}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-lg transition-colors"
            >
              <Icon name="arrowUpRightFromSquare" className="h-4 w-4" />
            </a>
            <a
              href={`${config.web_url}/wp-admin/post.php?post=${layout.id}&action=elementor`}
              target="_blank"
              rel="noreferrer"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 ml-1 text-xs font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 transition-colors"
            >
              <Icon name="pencil" className="h-3.5 w-3.5" />
              {__('Edit Design', 'sky-elementor-addons')}
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={__('Close', 'sky-elementor-addons')}
              className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-200 rounded-lg transition-colors"
            >
              <Icon name="xmark" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ── Stage ── */}
        <div
          ref={stageRef}
          className="relative flex-1 overflow-hidden bg-gray-100 dark:bg-gray-950 p-4 flex justify-center items-start"
        >
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-950 z-10">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-500" />
            </div>
          )}

          <div
            className="bg-white rounded-lg shadow-lg overflow-hidden flex-shrink-0"
            style={{ width: deviceWidth * scale, height: frameH * scale }}
          >
            <iframe
              key={`${layout.id}-${reloadKey}`}
              ref={frameRef}
              src={previewUrl}
              onLoad={handleLoad}
              title={__('Template preview', 'sky-elementor-addons')}
              style={{
                width: deviceWidth,
                height: frameH,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                border: 0,
                display: 'block',
              }}
            />
          </div>
        </div>

        {/* ── Footer note ── */}
        <div className="px-4 md:px-6 py-2.5 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40 flex-shrink-0">
          <p className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
            <Icon name="infoCircle" className="h-3 w-3 flex-shrink-0" />
            {__('This template rendered on its own — the surrounding page and other templates are not shown.', 'sky-elementor-addons')}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ThemeBuilderPreview;
