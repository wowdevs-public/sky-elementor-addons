import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { __, sprintf } from "@wordpress/i18n";
import Swal from 'sweetalert2';

import { AppContext } from "./includes/AppContext";
import SystemInfo from "./includes/SystemInfo";
import Icon from "./includes/Icons";


const config = () => window.SkyAddonsConfig || {};

const post = (body) =>
  fetch(window.ajaxurl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: new URLSearchParams(body).toString(),
  }).then((res) => res.json());

const Toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
});

const formatBytes = (bytes) => {
  if (!bytes) return '—';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i ? 1 : 0)} ${sizes[i]}`;
};

// Re-entering the tab within this window reuses what is already on screen —
// long enough that flicking between tabs does not spam admin-ajax.
const REFRESH_ON_RETURN_MS = 3000;

// Bundle timestamps are unix seconds; 0 means "never generated".
const formatDate = (timestamp) => {
  if (!timestamp) return '—';
  return new Date(timestamp * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

// Every feature group is a toggle, so a bare enabled count reads as the whole
// truth — "Integrations 0" looked like the plugin shipped none. Always pair it
// with the total the count came out of. An empty group prints a dash rather than
// "0 / 0": a fresh install has no templates or scripts, and that is not a count.
const ratio = (enabled, total) => (total > 0 ? `${enabled} / ${total}` : '—');

const ASSET_MODE_LABELS = {
  generated: __('Auto Optimize', 'sky-elementor-addons'),
  full: __('Plugin Bundle', 'sky-elementor-addons'),
  'per-widget': __('Per Widget', 'sky-elementor-addons'),
};

// Tab switching rides the URL hash — Dashboard.jsx already listens for
// hashchange, so no callback needs threading down through props.
const goToTab = (tab) => {
  window.location.hash = tab;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

/**
 * Segmented progress ring, drawn as plain SVG.
 *
 * `segments` is an array of { value, color }. Anything left over after the
 * segments is drawn as the muted track, so a card can show "3 of 10" without
 * doing any of the arithmetic itself.
 */
const Ring = ({ segments, total, size = 74, stroke = 9, children }) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const sum = total || segments.reduce((carry, segment) => carry + segment.value, 0) || 1;

  let consumed = 0;

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-gray-100 dark:stroke-gray-800"
        />
        {segments.map((segment, index) => {
          const length = (Math.max(segment.value, 0) / sum) * circumference;
          const offset = consumed;
          consumed += length;

          if (length <= 0) return null;

          return (
            <circle
              key={index}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            />
          );
        })}
      </svg>
      {children && (
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none text-sm font-bold text-gray-900 dark:text-white">
          {children}
        </span>
      )}
    </div>
  );
};

const StatCard = ({ label, rows, ring, footer }) => (
  <div className="flex flex-col rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-5">
    <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">{label}</h3>
    <div className="flex items-center gap-4">
      <ul className="flex-1 min-w-0 flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-2 text-xs text-gray-400 dark:text-gray-500">
            {row.color && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: row.color }} />}
            <span className="truncate uppercase tracking-wide">{row.label}</span>
            <span className="ml-auto font-bold text-sm text-gray-800 dark:text-gray-100">{row.value}</span>
          </li>
        ))}
      </ul>
      {ring}
    </div>
    {footer && <div className="mt-auto pt-3">{footer}</div>}
  </div>
);

const CardLink = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8441A4] dark:text-purple-300 hover:gap-2.5 transition-all"
  >
    {children}
    <Icon name="arrowRight" className="h-3.5 w-3.5" />
  </button>
);

/**
 * Two headers, not one with a flag: a Pro install gets a dark, restrained
 * treatment that reads as premium, a free install gets a plain light bar with
 * the upgrade path. Version numbers sit in the meta line rather than as a pill —
 * they matter for support, not for identity.
 */
const ProHeader = ({ elementorLine }) => (
  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1c0f30] via-[#3a1d5c] to-[#150a26] border border-purple-400/20 px-6 py-5">
    <span className="pointer-events-none absolute -top-16 -right-10 w-56 h-56 rounded-full bg-[#e052bd]/20 blur-3xl" />
    <span className="pointer-events-none absolute -bottom-20 left-10 w-52 h-52 rounded-full bg-[#8441A4]/30 blur-3xl" />

    <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-4">
      {config().logo && (
        <img src={config().logo} alt="" className="h-12 w-auto max-w-[8rem] shrink-0 rounded-xl bg-white p-2 shadow-sm ring-1 ring-white/20 object-contain" />
      )}
      <div className="flex-1 min-w-0">
        <h1 className="flex items-center gap-2.5 flex-wrap m-0 p-0 text-xl font-bold text-white leading-none">
          {config().plugin_name}
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-gradient-to-r from-[#f5d180] to-[#d9a441] text-[#3a2a06] shadow-sm">
            <Icon name="crown" className="h-3.5 w-3.5" />
            {__('Premium', 'sky-elementor-addons')}
          </span>
        </h1>
        <p className="text-xs text-white/50 mt-2 mb-0">{elementorLine}</p>
      </div>
      <div className="flex items-center gap-2">
        <a
          href="https://skyaddons.com/docs/sky-addons/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg border border-white/20 text-white/90 hover:bg-white/10 transition-colors"
        >
          <Icon name="book" className="h-4 w-4" />
          {__('Docs', 'sky-elementor-addons')}
        </a>
        {/* White Label can hide the License tab for this administrator; a button to it would do nothing. */}
        {(window.SkyAddonsConfig?.white_label?.license_panel || 'show') !== 'hide' && (
          <button
            type="button"
            onClick={() => goToTab('license')}
            className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg border border-white/20 text-white/90 hover:bg-white/10 transition-colors"
          >
            <Icon name="key" className="h-4 w-4" />
            {__('License', 'sky-elementor-addons')}
          </button>
        )}
        <button
          type="button"
          onClick={() => goToTab('faqs')}
          className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg bg-white text-[#2d1b4e] hover:bg-white/90 transition-colors"
        >
          <Icon name="headset" className="h-4 w-4" />
          {__('Priority support', 'sky-elementor-addons')}
        </button>
      </div>
    </div>
  </div>
);

const FreeHeader = ({ elementorLine }) => (
  <div className="flex flex-col md:flex-row md:items-center gap-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-5 py-4">
    {config().logo && (
      <img src={config().logo} alt="" className="h-10 w-auto max-w-[8rem] shrink-0 object-contain" />
    )}
    <div className="flex-1 min-w-0">
      <h1 className="flex items-center gap-2.5 flex-wrap m-0 p-0 text-lg font-bold text-gray-900 dark:text-white leading-none">
        {config().plugin_name}
        <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
          {__('Free', 'sky-elementor-addons')}
        </span>
      </h1>
      <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 mb-0">{elementorLine}</p>
    </div>
    <div className="flex items-center gap-2">
      <a
        href="https://skyaddons.com/docs/sky-addons/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
      >
        <Icon name="book" className="h-4 w-4" />
        {__('Docs', 'sky-elementor-addons')}
      </a>
      <a
        href="https://skyaddons.com/pricing/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-lg bg-gradient-to-r from-indigo-800 to-purple-600 text-white hover:opacity-90 transition-opacity"
      >
        <Icon name="crown" className="h-4 w-4" />
        {__('Upgrade to Pro', 'sky-elementor-addons')}
      </a>
    </div>
  </div>
);

const NOTICE_TONES = {
  error: {
    icon: "triangleExclamation",
    wrap: 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800',
    icon_color: 'text-red-500',
    title: 'text-red-800 dark:text-red-200',
    body: 'text-red-600 dark:text-red-300',
  },
  warning: {
    icon: "triangleExclamation",
    wrap: 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800',
    icon_color: 'text-amber-500',
    title: 'text-amber-800 dark:text-amber-200',
    body: 'text-amber-700 dark:text-amber-300',
  },
  info: {
    icon: "circleArrowUp",
    wrap: 'bg-sky-50 border-sky-200 dark:bg-sky-900/20 dark:border-sky-800',
    icon_color: 'text-sky-500',
    title: 'text-sky-800 dark:text-sky-200',
    body: 'text-sky-700 dark:text-sky-300',
  },
};

const HealthNotices = ({ issues }) => {
  if (!issues.length) return null;

  return (
    <div className="flex flex-col gap-3">
      {issues.map((issue) => {
        const tone = NOTICE_TONES[issue.severity] || NOTICE_TONES.warning;
        return (
          <div
            key={issue.id}
            className={`flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border px-5 py-4 ${tone.wrap}`}
          >
            <Icon name={tone.icon} className={`h-4 w-4 flex-shrink-0 ${tone.icon_color}`} />
            <div className="flex-1 min-w-0">
              <h3 className={`text-sm font-semibold ${tone.title}`}>
                {issue.title}
              </h3>
              <p className={`text-xs mt-0.5 ${tone.body}`}>
                {issue.msg}
              </p>
            </div>
            {issue.label && (issue.url || issue.tab) && (
              issue.url ? (
                <a
                  href={issue.url}
                  className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  {issue.label}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => goToTab(issue.tab)}
                  className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  {issue.label}
                </button>
              )
            )}
          </div>
        );
      })}
    </div>
  );
};

const GettingStarted = ({ checklist, onDismiss }) => {
  const items = checklist?.items || [];
  const doneCount = items.filter((item) => item.done).length;
  const percent = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-r from-indigo-800 to-purple-600 text-white shadow-sm">
          <Icon name="wandMagicSparkles" className="h-4 w-4" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {__('Getting started', 'sky-elementor-addons')}
          </h2>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            {sprintf(
              /* translators: 1: completed step count. 2: total step count. */
              __('%1$d of %2$d done — each step checks itself off automatically.', 'sky-elementor-addons'),
              doneCount,
              items.length
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="flex-shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          title={__('Hide this checklist', 'sky-elementor-addons')}
          aria-label={__('Hide this checklist', 'sky-elementor-addons')}
        >
          <Icon name="xmark" className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="h-1 bg-gray-100 dark:bg-gray-800">
        <div
          className="h-full bg-gradient-to-r from-indigo-800 to-purple-600 transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-5 py-3.5">
            <span
              className={`flex-shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full border ${item.done
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : 'border-gray-300 dark:border-gray-600'
                }`}
            >
              {item.done && <Icon name="check" className="h-3.5 w-3.5" />}
            </span>
            <div className="flex-1 min-w-0">
              <h3 className={`text-sm font-medium ${item.done ? 'text-gray-400 dark:text-gray-500 line-through' : 'text-gray-800 dark:text-gray-100'}`}>
                {item.label}
              </h3>
              {!item.done && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{item.desc}</p>}
            </div>
            {!item.done && (
              item.url ? (
                <a
                  href={item.url}
                  className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {__('Start', 'sky-elementor-addons')}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => goToTab(item.tab)}
                  className="flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {__('Start', 'sky-elementor-addons')}
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

const QUICK_ACTIONS = [
  { id: 'page', icon: "plus", label: __('New page with Elementor', 'sky-elementor-addons'), path: 'post-new.php?post_type=page' },
  { id: 'template', icon: "folderOpen", label: __('New Theme Builder template', 'sky-elementor-addons'), path: 'post-new.php?post_type=wowdevs-hooks' },
  { id: 'widgets', icon: "objectGroup", label: __('Manage widgets', 'sky-elementor-addons'), tab: 'widgets' },
  { id: 'extensions', icon: "cubes", label: __('Manage extensions', 'sky-elementor-addons'), tab: 'extensions' },
  { id: 'scripts', icon: "code", label: __('Custom scripts', 'sky-elementor-addons'), tab: 'custom_scripts' },
  { id: 'assets', icon: "bolt", label: __('Asset delivery', 'sky-elementor-addons'), tab: 'advanced' },
];

const QuickActions = () => (
  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
    {QUICK_ACTIONS.map((action) => {
      const content = (
        <>
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-[#8441A4] dark:text-purple-300 group-hover:bg-[#8441A4] group-hover:text-white transition-colors">
            <Icon name={action.icon} className="h-3.5 w-3.5" />
          </span>
          <span className="text-sm font-medium text-gray-700 dark:text-gray-200 text-left leading-tight">{action.label}</span>
        </>
      );

      const className = "group flex items-center gap-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-4 py-3.5 hover:border-[#8441A4] dark:hover:border-purple-500 transition-colors";

      return action.path ? (
        <a key={action.id} href={config().admin_url + action.path} className={className}>
          {content}
        </a>
      ) : (
        <button key={action.id} type="button" onClick={() => goToTab(action.tab)} className={className}>
          {content}
        </button>
      );
    })}
  </div>
);

/**
 * Usage bars. Deliberately plain CSS — a charting library would add more
 * kilobytes than the whole dashboard bundle for five horizontal bars.
 */
const UsageInsights = ({ widgets, onDisableIdle, disabling }) => {
  const top = widgets?.top || [];
  const max = top.length ? top[0].count : 0;

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
          <Icon name="gaugeHigh" className="h-4 w-4" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {__('Widget usage', 'sky-elementor-addons')}
          </h2>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            {__('Counted from what Elementor has actually placed on your site.', 'sky-elementor-addons')}
          </p>
        </div>
      </div>

      {top.length > 0 ? (
        <ul className="px-5 py-4 flex flex-col gap-3">
          {top.map((widget) => (
            <li key={widget.name} className="flex items-center gap-3">
              <span className="w-40 flex-shrink-0 text-xs font-medium text-gray-600 dark:text-gray-300 truncate" title={widget.label}>
                {widget.label}
              </span>
              <span className="flex-1 h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-indigo-800 to-purple-600"
                  style={{ width: `${max ? Math.max((widget.count / max) * 100, 4) : 0}%` }}
                />
              </span>
              <span className="w-10 flex-shrink-0 text-xs font-semibold text-gray-700 dark:text-gray-200 text-right">
                {widget.count}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-gray-500 dark:text-gray-400 text-center">
          {__('No Sky widgets placed yet. Open a page in Elementor and search for "Sky".', 'sky-elementor-addons')}
        </p>
      )}

      {widgets?.idle > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <p className="flex-1 text-xs text-gray-600 dark:text-gray-300">
            {sprintf(
              /* translators: %d: number of enabled widgets that are not used anywhere. */
              __('%d enabled widgets are not used anywhere on your site. Turning them off shrinks the CSS and JS your visitors download.', 'sky-elementor-addons'),
              widgets.idle
            )}
          </p>
          <button
            type="button"
            onClick={onDisableIdle}
            disabled={disabling}
            className="flex-shrink-0 text-xs font-semibold px-3.5 py-2 rounded-lg bg-[#8441A4] text-white hover:bg-opacity-90 disabled:opacity-60 transition-colors"
          >
            {disabling ? __('Disabling…', 'sky-elementor-addons') : __('Disable unused widgets', 'sky-elementor-addons')}
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * "Pick up where you left off" — the single most-clicked thing for a returning
 * admin, and it saves a trip through the pages list.
 */
const RecentEdits = ({ recent }) => {
  if (!recent?.length) return null;

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm">
          <Icon name="penToSquare" className="h-4 w-4" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {__('Continue editing', 'sky-elementor-addons')}
          </h2>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            {__('Recently edited with Elementor.', 'sky-elementor-addons')}
          </p>
        </div>
      </div>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {recent.map((item) => (
          <li key={item.id}>
            <a
              href={item.edit_url}
              className="group flex items-center gap-3 px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
            >
              {item.avatar && (
                <img
                  src={item.avatar}
                  alt=""
                  width="24"
                  height="24"
                  loading="lazy"
                  className="w-6 h-6 rounded-full flex-shrink-0"
                  title={item.author}
                />
              )}
              <div className="flex-1 min-w-0">
                <span className="block text-sm font-medium text-gray-700 dark:text-gray-200 truncate group-hover:text-[#8441A4] dark:group-hover:text-purple-300 transition-colors">
                  {item.title}
                </span>
                <span className="block text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">
                  {item.type} · {item.modified}
                  {item.author && (
                    <>
                      {' · '}
                      {sprintf(
                        /* translators: %s: display name of the person who last edited the page. */
                        __('by %s', 'sky-elementor-addons'),
                        item.author
                      )}
                    </>
                  )}
                </span>
              </div>
              <Icon name="arrowRight" className="h-4 w-4 text-gray-300 group-hover:text-[#8441A4] dark:group-hover:text-purple-300 transition-colors" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
};

/**
 * changelog.txt entries carry markdown links -- [Advanced Table](https://...) -- so the
 * doc URL survives into the dashboard. Render those as real anchors and leave the rest
 * as plain text. Only http(s) targets are linked, so a malformed entry can never emit
 * a javascript: URL.
 */
const CHANGELOG_LINK = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

const renderEntry = (text) => {
  if (typeof text !== 'string') return text;

  const nodes = [];
  let last = 0;
  let match;

  CHANGELOG_LINK.lastIndex = 0;
  while ((match = CHANGELOG_LINK.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(
      <a
        key={match.index}
        href={match[2]}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#8441A4] dark:text-purple-300 hover:underline"
      >
        {match[1]}
      </a>
    );
    last = match.index + match[0].length;
  }

  if (!nodes.length) return text;
  if (last < text.length) nodes.push(text.slice(last));

  return nodes;
};

/**
 * Releases from `version` back to and including the last major (x.0.0), read
 * from the plugin's own changelog.txt. Blocks before `version` (an unreleased
 * WIP section) are skipped. Returns [] whenever the file can't be trusted (not
 * a changelog, `version` missing or empty) so the caller keeps its fallback.
 */
const parseReleases = (text, version) => {
  if (typeof text !== 'string' || !text || !version) return [];

  const blocks = [];
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    const heading = line.match(/^=\s*([0-9.]+)\s*(?:\[([^\]]*)\])?/);
    if (heading) {
      blocks.push({ version: heading[1], date: (heading[2] || '').trim(), items: [] });
    } else if (blocks.length && line.startsWith('*')) {
      const entry = line.replace(/^\*+/, '').trim();
      if (entry) blocks[blocks.length - 1].items.push(entry);
    }
  });

  const start = blocks.findIndex((block) => block.version === version);
  if (start < 0) return [];

  const end = blocks.findIndex((block, index) => index >= start && /^\d+(\.0)*$/.test(block.version));
  const releases = blocks.slice(start, end < 0 ? blocks.length : end + 1).filter((block) => block.items.length);

  // The current release must lead the list, or the header and list disagree.
  return releases[0]?.version === version ? releases : [];
};

/**
 * Release notes for whichever plugins are installed. Core and Pro ship separate
 * changelog.txt files and separate version numbers, so they get separate tabs
 * rather than one merged list that hides which plugin changed.
 */
const WhatsNew = ({ whatsNew }) => {
  const sources = [
    { key: 'core', label: __('Core', 'sky-elementor-addons'), release: whatsNew?.core },
    { key: 'pro', label: __('Pro', 'sky-elementor-addons'), release: whatsNew?.pro },
  ].filter((source) => source.release?.items?.length);

  const [active, setActive] = useState(sources[0]?.key);
  // Full history per tab, loaded from changelog.txt; until then (or if the
  // fetch fails) the single release from the server is shown.
  const [history, setHistory] = useState({});

  const config = window.SkyAddonsConfig || {};
  const changelogUrl = (key) => {
    const root = config.root_url || '';
    if (key !== 'pro') return root;
    const proRoot = root.replace(/sky-elementor-addons\/?$/, 'sky-elementor-addons-pro/');
    // Unexpected folder name: never read Core's file for the Pro tab.
    return proRoot !== root ? proRoot : '';
  };

  useEffect(() => {
    const source = sources.find((s) => s.key === active) || sources[0];
    const version = source?.release?.version;
    const base = source ? changelogUrl(source.key) : '';
    if (!source || !version || !base || history[source.key]) return;

    fetch(`${base}changelog.txt?ver=${encodeURIComponent(version)}`)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        const releases = parseReleases(text, version);
        if (releases.length) setHistory((prev) => ({ ...prev, [source.key]: releases }));
      })
      .catch(() => {});
  }, [active]);

  if (!sources.length) return null;

  const current = sources.find((source) => source.key === active) || sources[0];
  const release = current.release;
  const releases = history[current.key] || [release];

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm">
          <Icon name="star" className="h-4 w-4" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {__('What is new', 'sky-elementor-addons')}
          </h2>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            {`${current.label} ${release.version}`}
            {release.date ? ` · ${release.date}` : ''}
            {release.unreleased ? ` · ${__('in development', 'sky-elementor-addons')}` : ''}
          </p>
        </div>

        {sources.length > 1 && (
          <div className="flex-shrink-0 flex items-center gap-1 p-0.5 rounded-lg bg-gray-100 dark:bg-gray-800">
            {sources.map((source) => (
              <button
                key={source.key}
                type="button"
                onClick={() => setActive(source.key)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${source.key === current.key
                  ? 'bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
              >
                {source.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* Current release back to the last major one (see parse_changelog()); scrolls when long. */}
      <div className="max-h-80 overflow-y-auto px-5 py-4 flex flex-col gap-5">
        {releases.map((entry, releaseIndex) => (
          <div key={`${entry.version}-${releaseIndex}`}>
            {releases.length > 1 && (
              <p className="mb-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                {entry.version}
                {entry.date ? ` · ${entry.date}` : ''}
                {entry.unreleased ? ` · ${__('in development', 'sky-elementor-addons')}` : ''}
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {(entry.items || []).map((item, index) => (
                <li key={index} className="flex items-start gap-2.5 text-sm text-gray-600 dark:text-gray-300">
                  <Icon name="circleCheck" className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-emerald-500" />
                  <span className="min-w-0 break-words">{renderEntry(item)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="px-5 py-3 border-t border-gray-100 dark:border-gray-700">
        <a
          href="https://skyaddons.com/changelog/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[#8441A4] dark:text-purple-300 hover:underline"
        >
          {__('Full changelog', 'sky-elementor-addons')}
        </a>
      </div>
    </div>
  );
};

const PromoStrip = ({ isPro }) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
    {!isPro && (
      <div className="lg:col-span-2 rounded-2xl bg-gradient-to-r from-indigo-800 to-purple-600 p-6 text-white">
        <h2 className="text-lg font-bold mb-1.5">{__('Unlock every widget with Pro', 'sky-elementor-addons')}</h2>
        <p className="text-sm text-white/80 mb-4 max-w-xl">
          {__('Pro adds the premium widgets, dynamic content, and priority support on top of everything you already have.', 'sky-elementor-addons')}
        </p>
        <a
          href="https://skyaddons.com/pricing/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-[#8441A4] text-sm font-semibold hover:bg-white/90 transition-colors"
        >
          {__('See pricing', 'sky-elementor-addons')}
          <Icon name="arrowRight" className="h-4 w-4" />
        </a>
      </div>
    )}

    <div className={`rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6 ${isPro ? 'lg:col-span-3' : ''}`}>
      <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-3">
        {__('Resources', 'sky-elementor-addons')}
      </h2>
      <div className="flex flex-col gap-2.5">
        <a href="https://skyaddons.com/docs/sky-addons/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-purple-300 transition-colors">
          <Icon name="book" className="h-3.5 w-3.5 text-gray-400" />
          {__('Documentation', 'sky-elementor-addons')}
        </a>
        <a href={isPro ? 'https://wowdevs.com/support' : 'https://wordpress.org/support/plugin/sky-elementor-addons/'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-purple-300 transition-colors">
          <Icon name="headset" className="h-3.5 w-3.5 text-gray-400" />
          {__('Contact support', 'sky-elementor-addons')}
        </a>
        <a href="https://www.youtube.com/watch?v=wSIDsoSKK1c" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-purple-300 transition-colors">
          <Icon name="play" className="h-3.5 w-3.5 text-gray-400" />
          {__('Watch the video tour', 'sky-elementor-addons')}
        </a>
        <a href="https://wordpress.org/support/plugin/sky-elementor-addons/reviews/#new-post" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-purple-300 transition-colors">
          <Icon name="star" className="h-3.5 w-3.5 text-gray-400" />
          {__('Rate Sky Addons', 'sky-elementor-addons')}
        </a>
      </div>
    </div>
  </div>
);

const Welcome = () => {
  const { refreshKey, triggerRefresh } = useContext(AppContext);

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [disabling, setDisabling] = useState(false);
  const [checklistHidden, setChecklistHidden] = useState(false);
  const lastLoadRef = useRef(0);

  const loadSummary = useCallback(async () => {
    lastLoadRef.current = Date.now();

    try {
      const data = await post({
        action: 'sky_addons_get_settings',
        action_type: 'dashboard',
        _wpnonce: config().nonce,
      });

      if (data?.success) {
        setSummary(data.data);
      }
    } catch (error) {
      console.error('Error loading dashboard summary:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // refreshKey is bumped by RenderFeatures after a widget/extension save, so
  // toggling widgets on another tab invalidates these counts immediately.
  useEffect(() => {
    loadSummary();
  }, [loadSummary, refreshKey]);

  // This tab stays mounted while hidden, so coming back to it does not remount
  // and would otherwise show whatever was true when the page first loaded.
  // Tabs that never call triggerRefresh (Advanced, Theme Builder) are covered here.
  useEffect(() => {
    const handleHashChange = () => {
      const isActive = window.location.hash.replace('#', '') === 'dashboard';

      if (isActive && Date.now() - lastLoadRef.current > REFRESH_ON_RETURN_MS) {
        loadSummary();
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [loadSummary]);

  const dismissChecklist = async () => {
    setChecklistHidden(true);
    try {
      await post({
        action: 'sky_addons_set_settings',
        action_type: 'dismiss_getting_started',
        _wpnonce: config().nonce,
      });
    } catch (error) {
      console.error('Error hiding the checklist:', error);
    }
  };

  const disableIdleWidgets = async () => {
    const confirmed = await Swal.fire({
      icon: 'question',
      title: __('Disable unused widgets?', 'sky-elementor-addons'),
      text: __('Widgets that are not placed on any page will be turned off. You can re-enable them any time from the Widgets tab.', 'sky-elementor-addons'),
      showCancelButton: true,
      confirmButtonText: __('Disable them', 'sky-elementor-addons'),
      cancelButtonText: __('Cancel', 'sky-elementor-addons'),
      confirmButtonColor: '#8441A4',
    });

    if (!confirmed.isConfirmed) return;

    setDisabling(true);
    try {
      const data = await post({
        action: 'sky_addons_set_settings',
        action_type: 'disable_idle_widgets',
        _wpnonce: config().nonce,
      });

      if (data?.success && 'success' === data?.data?.status) {
        Toast.fire({ icon: 'success', title: data.data.title, text: data.data.msg });
        await loadSummary();
        // Widgets/Extensions tabs may already be mounted with the old toggles.
        triggerRefresh();
      } else {
        Swal.fire({
          icon: 'info',
          title: data?.data?.title || __('Nothing changed', 'sky-elementor-addons'),
          text: data?.data?.msg || '',
        });
      }
    } catch (error) {
      Swal.fire({
        icon: 'error',
        title: __('Error', 'sky-elementor-addons'),
        text: __('The widgets could not be updated.', 'sky-elementor-addons'),
      });
    } finally {
      setDisabling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#8441A4]" />
        <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">{__('Loading your dashboard…', 'sky-elementor-addons')}</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-8 text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {__('The dashboard data could not be loaded. Reload the page to try again.', 'sky-elementor-addons')}
        </p>
      </div>
    );
  }

  const {
    widgets,
    extensions,
    third_party: thirdParty,
    theme_builder: themeBuilder,
    custom_scripts: customScripts,
    assets,
    elementor,
    pro,
    health,
    checklist,
    whats_new: whatsNew,
  } = summary;

  // Every step derives from real state, so a finished checklist has nothing left
  // to say — it hides itself rather than asking established sites to dismiss it.
  // It reappears if a step ever regresses (e.g. the last Theme Builder template
  // is deleted), which is the only time it is worth a row again.
  const checklistItems = checklist?.items || [];
  const checklistComplete = checklistItems.length > 0 && checklistItems.every((item) => item.done);
  const showChecklist = !checklistHidden && !checklist?.dismissed && !checklistComplete;

  // widgets.* already covers core + integrations; core/third_party carry the split
  // so the breakdown card can show where those enabled widgets come from.
  const widgetsDisabled = Math.max(widgets.total - widgets.enabled, 0);
  const lockedWidgets = widgets.locked || 0;
  const coreEnabled = summary.core?.enabled ?? widgets.enabled;
  const coreTotal = summary.core?.total ?? widgets.total;
  const integrationsEnabled = thirdParty?.enabled ?? 0;
  const integrationsTotal = thirdParty?.total ?? 0;

  // Content-backed feature groups. Both are per-record toggles, so they get the
  // same active-of-total treatment as the shipped groups — but they stay out of
  // the shipped-feature headline below, which must only move when a release adds
  // something, not when the user writes a script.
  const templates = themeBuilder || { enabled: 0, total: 0 };
  const scripts = customScripts || { enabled: 0, total: 0 };

  // Card-local ring: what this card's own rows add up to.
  const featuresEnabled = extensions.enabled + templates.enabled + scripts.enabled;
  const featuresTotal = extensions.total + templates.total + scripts.total;

  // The one headline number: everything the install ships that can be toggled.
  // Derived from the same counts the cards use, so a widget or extension added in
  // a future release raises it with no code change here. Pro-locked entries are
  // excluded on free installs — the Widgets card's "Pro only" row owns those, and
  // counting them would promise features the install cannot render.
  // Declared above `environment` — the meta line reads these, and a const read
  // before its declaration is a TDZ crash, not a hoist.
  const shippedEnabled = coreEnabled + integrationsEnabled + extensions.enabled;
  const shippedTotal = coreTotal + integrationsTotal + extensions.total;

  // Versions belong here — useful when reporting a bug, noise next to the name.
  // The feature tally rides along because it answers "how much of what I own is
  // on" once, in one place, instead of asking the reader to add up four cards.
  const environment = [
    sprintf(
      /* translators: 1: enabled feature count. 2: total feature count. */
      __('%1$d of %2$d features active', 'sky-elementor-addons'),
      shippedEnabled,
      shippedTotal
    ),
    elementor.active
      ? sprintf(
        /* translators: %s: detected Elementor version. */
        __('Elementor %s', 'sky-elementor-addons'),
        elementor.version || ''
      )
      : __('Elementor not active', 'sky-elementor-addons'),
    sprintf(
      /* translators: %s: Sky Addons core version. */
      __('Core %s', 'sky-elementor-addons'),
      summary.version
    ),
    pro.active && pro.version
      ? sprintf(
        /* translators: %s: Sky Addons Pro version. */
        __('Pro %s', 'sky-elementor-addons'),
        pro.version
      )
      : '',
  ].filter(Boolean).join('  ·  ');

  // Each mode serves a different thing, so the card reports what that mode
  // actually does. Only Auto Optimize has a build to date-stamp; Plugin Bundle
  // serves the file shipped in the plugin; Per Widget has no bundle at all.
  const assetModeRow = { label: __('Mode', 'sky-elementor-addons'), value: ASSET_MODE_LABELS[assets.mode] || assets.mode };
  const assetRows = {
    generated: [
      assetModeRow,
      { label: __('Bundle', 'sky-elementor-addons'), value: formatBytes(assets.total_bytes) },
      { label: __('Built', 'sky-elementor-addons'), value: formatDate(assets.generated) },
    ],
    full: [
      assetModeRow,
      { label: __('Bundle', 'sky-elementor-addons'), value: formatBytes(assets.full_bytes) },
      { label: __('Includes', 'sky-elementor-addons'), value: __('All widgets', 'sky-elementor-addons') },
    ],
    'per-widget': [
      assetModeRow,
      { label: __('Bundle', 'sky-elementor-addons'), value: __('None', 'sky-elementor-addons') },
      { label: __('Loads', 'sky-elementor-addons'), value: __('Per widget', 'sky-elementor-addons') },
    ],
  }[assets.mode] || [
      assetModeRow,
      { label: __('Bundle', 'sky-elementor-addons'), value: formatBytes(assets.total_bytes) },
      { label: __('Built', 'sky-elementor-addons'), value: formatDate(assets.generated) },
    ];

  return (
    <div className="flex flex-col gap-5">

      {pro.active
        ? <ProHeader elementorLine={environment} />
        : <FreeHeader elementorLine={environment} />}

      <HealthNotices issues={health || []} />

      {/* Status cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label={__('Widgets', 'sky-elementor-addons')}
          rows={[
            // Split by origin, not by state: "Enabled 102 / Total 119" hid the fact
            // that 15 of those 119 are integrations sitting untouched at zero.
            { label: __('Core', 'sky-elementor-addons'), value: ratio(coreEnabled, coreTotal), color: '#8441A4' },
            { label: __('Integrations', 'sky-elementor-addons'), value: ratio(integrationsEnabled, integrationsTotal), color: '#e052bd' },
            // Free installs list Pro widgets but cannot render them — shown as a
            // separate row so the other counts stay honest about what is usable.
            ...(lockedWidgets > 0
              ? [{ label: __('Pro only', 'sky-elementor-addons'), value: lockedWidgets, color: '#d9a441' }]
              : [{ label: __('Disabled', 'sky-elementor-addons'), value: widgetsDisabled }]),
          ]}
          ring={
            <Ring total={widgets.total} segments={[{ value: widgets.enabled, color: '#8441A4' }]}>
              {widgets.total ? `${Math.round((widgets.enabled / widgets.total) * 100)}%` : '0%'}
            </Ring>
          }
          footer={lockedWidgets > 0
            ? <CardLink onClick={() => goToTab('license')}>{__('Unlock Pro widgets', 'sky-elementor-addons')}</CardLink>
            : <CardLink onClick={() => goToTab('widgets')}>{__('Manage widgets', 'sky-elementor-addons')}</CardLink>}
        />

        <StatCard
          label={__('Usage', 'sky-elementor-addons')}
          rows={[
            { label: __('In use', 'sky-elementor-addons'), value: widgets.used, color: '#10b981' },
            { label: __('Idle', 'sky-elementor-addons'), value: widgets.idle, color: '#fbbf24' },
            { label: __('Enabled', 'sky-elementor-addons'), value: widgets.enabled },
          ]}
          ring={
            <Ring
              total={widgets.enabled || 1}
              segments={[
                { value: widgets.used, color: '#10b981' },
                { value: widgets.idle, color: '#fbbf24' },
              ]}
            >
              {widgets.used}
            </Ring>
          }
          footer={widgets.idle > 0
            ? <CardLink onClick={disableIdleWidgets}>{__('Disable idle widgets', 'sky-elementor-addons')}</CardLink>
            : <span className="text-xs text-gray-400 dark:text-gray-500">{__('Nothing sitting idle.', 'sky-elementor-addons')}</span>}
        />

        <StatCard
          label={__('Features', 'sky-elementor-addons')}
          rows={[
            // Core and integrations moved to the Widgets card — repeating them here
            // gave the two cards different denominators for the same things.
            { label: __('Extensions', 'sky-elementor-addons'), value: ratio(extensions.enabled, extensions.total), color: '#38bdf8' },
            { label: __('Templates', 'sky-elementor-addons'), value: ratio(templates.enabled, templates.total), color: '#e052bd' },
            { label: __('Scripts', 'sky-elementor-addons'), value: ratio(scripts.enabled, scripts.total), color: '#10b981' },
          ]}
          ring={
            <Ring
              total={featuresTotal || 1}
              segments={[
                { value: extensions.enabled, color: '#38bdf8' },
                { value: templates.enabled, color: '#e052bd' },
                { value: scripts.enabled, color: '#10b981' },
              ]}
            >
              {featuresEnabled}
              <em className="not-italic mt-0.5 text-[9px] font-semibold text-gray-400 dark:text-gray-500">
                {sprintf(
                  /* translators: %d: total available feature count. */
                  __('of %d', 'sky-elementor-addons'),
                  featuresTotal
                )}
              </em>
            </Ring>
          }
          footer={<CardLink onClick={() => goToTab('extensions')}>{__('Manage extensions', 'sky-elementor-addons')}</CardLink>}
        />

        <StatCard
          label={__('Asset delivery', 'sky-elementor-addons')}
          rows={assetRows}
          ring={
            <span className="flex-shrink-0 inline-flex items-center justify-center w-[74px] h-[74px] rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-500">
              <Icon name="bolt" className="h-6 w-6" />
            </span>
          }
          footer={<CardLink onClick={() => goToTab('advanced')}>{__('Change mode', 'sky-elementor-addons')}</CardLink>}
        />
      </div>

      {showChecklist && <GettingStarted checklist={checklist} onDismiss={dismissChecklist} />}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <UsageInsights widgets={widgets} onDisableIdle={disableIdleWidgets} disabling={disabling} />

        <div>
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 mb-3">
            {__('Quick actions', 'sky-elementor-addons')}
          </h2>
          <QuickActions />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <RecentEdits recent={summary.recent} />
        <WhatsNew whatsNew={whatsNew} />
      </div>

      <SystemInfo />

      <PromoStrip isPro={pro.active} />
    </div>
  );
};

export default Welcome;
