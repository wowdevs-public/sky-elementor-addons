import React from 'react';
import { __ } from "@wordpress/i18n";
import Icon from "./Icons";

/**
 * GetPro.jsx — the Free vs Pro comparison.
 *
 * Every row below was read out of the code, not out of the marketing page. A row
 * claims a gate only where a gate exists, and the "Free" column is deliberately
 * generous: the rows that are ticked twice are what stops the table reading as a
 * paywall list. If you gate something new, add the row here; if you ungate
 * something, delete the row rather than leaving it to rot.
 *
 * The counts and gates each row reflects, so the next person can re-check them —
 * all of them live in `includes/admin/Classes/class-sky-addons-admin.php`:
 *   widgets ............. sky_addons_widgets, feature_type: 61 free / 58 pro (3rd party widgets included)
 *   extensions .......... sky_addons_extensions, feature_type: 14 free / 13 pro
 *   advanced features ... sky_addons_advanced_settings: 6 free, smooth-scroll pro
 *   integrations ........ sky_addons_api_* groups: all pro
 *   theme builder ....... includes/theme-builder/ ships in free, no pro_init gate
 *   asset manager ....... includes/optimizer/, three modes, no gate
 */

const PRICING_URL = 'https://skyaddons.com/pricing/';

// `free` / `pro`: true = included, false = not included, string = the actual limit.
// A string beats a tick — "61 of 119" converts better than a bare cross, because it
// tells the reader what they already have.
const COMPARISON = [
  {
    section: __('The library', 'sky-elementor-addons'),
    rows: [
      { label: __('Elementor widgets', 'sky-elementor-addons'), free: __('61', 'sky-elementor-addons'), pro: __('All 119', 'sky-elementor-addons') },
      { label: __('Extensions', 'sky-elementor-addons'), free: __('14', 'sky-elementor-addons'), pro: __('All 27', 'sky-elementor-addons') },
      { label: __('Template library', 'sky-elementor-addons'), free: __('Free templates', 'sky-elementor-addons'), pro: __('+ the whole Pro collection', 'sky-elementor-addons') },
      { label: __('Sites you can activate on', 'sky-elementor-addons'), free: __('Unlimited', 'sky-elementor-addons'), pro: __('1 to unlimited, by plan', 'sky-elementor-addons') },
      { label: __('Updates', 'sky-elementor-addons'), free: true, pro: true },
    ],
  },
  {
    section: __('Building your site', 'sky-elementor-addons'),
    rows: [
      { label: __('Theme Builder — header, footer, single, archive, 404, search', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Asset Manager — Auto Optimize, Plugin Bundle, Per Widget', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Dynamic Tags', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('SVG Support, Duplicator, Menu Duplicator, Video Link', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Turn any widget or extension off', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Smooth Scroll', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Custom Scripts — your own CSS and JS', 'sky-elementor-addons'), free: __('Site-wide or chosen pages', 'sky-elementor-addons'), pro: __('+ per element, in the editor', 'sky-elementor-addons') },
      { label: __('Display Conditions — show or hide any element by rule', 'sky-elementor-addons'), free: false, pro: true },
    ],
  },
  {
    section: __('Motion and effects', 'sky-elementor-addons'),
    rows: [
      { label: __('Button Effects, Floating Effects, Reveal Effects, Ripples', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Sticky, Tilt, Equal Height, Wrapper Link', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Gradient Text, Grid Canvas, Backdrop Filter, Custom Clip Path', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('Parallax', 'sky-elementor-addons'), free: __('Simple Parallax', 'sky-elementor-addons'), pro: __('+ Element, Background, Image Curtain', 'sky-elementor-addons') },
      { label: __('Text Animation and Scroll Fill', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Scroll Stack and Background Reveal', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Cursor Effects, Particles, Confetti', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Advanced Tooltip', 'sky-elementor-addons'), free: false, pro: true },
    ],
  },
  {
    section: __('Integrations', 'sky-elementor-addons'),
    rows: [
      { label: __('Mailchimp', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Instagram and Facebook Group feeds', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Google Maps and Google Login', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('reCAPTCHA on forms', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('OpenAI', 'sky-elementor-addons'), free: false, pro: true },
    ],
  },
  {
    section: __('Everything else', 'sky-elementor-addons'),
    rows: [
      { label: __('WooCommerce widgets', 'sky-elementor-addons'), free: __('A few', 'sky-elementor-addons'), pro: __('The full set', 'sky-elementor-addons') },
      { label: __('WPML and Polylang ready', 'sky-elementor-addons'), free: true, pro: true },
      { label: __('White label the plugin', 'sky-elementor-addons'), free: false, pro: true },
      { label: __('Support', 'sky-elementor-addons'), free: __('Community forum', 'sky-elementor-addons'), pro: __('Priority email support', 'sky-elementor-addons') },
    ],
  },
];

/** Inline Pro badge — Sky Addons has no shared ProBadge component. */
const ProBadge = ({ className = '' }) => (
  <span className={`rounded-md bg-violet-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-white ${className}`}>
    {__('Pro', 'sky-elementor-addons')}
  </span>
);

/** A tick, a dash, or the real limit spelled out. */
const Cell = ({ value, emphasis }) => {
  if (value === true) {
    return (
      <>
        <Icon name="check" className={`mx-auto h-4 w-4 ${emphasis ? 'text-violet-600 dark:text-violet-400' : 'text-emerald-600 dark:text-emerald-400'}`} aria-hidden="true" />
        <span className="sr-only">{__('Included', 'sky-elementor-addons')}</span>
      </>
    );
  }

  if (value === false) {
    return (
      <>
        <Icon name="minus" className="mx-auto h-4 w-4 text-gray-300 dark:text-gray-600" aria-hidden="true" />
        <span className="sr-only">{__('Not included', 'sky-elementor-addons')}</span>
      </>
    );
  }

  return (
    <span className={`text-sm ${emphasis ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>
      {value}
    </span>
  );
};

const CTA = ({ className = '' }) => (
  <a
    href={PRICING_URL}
    target="_blank"
    rel="noopener noreferrer"
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white no-underline shadow-sm transition-colors hover:bg-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 motion-reduce:transition-none dark:focus-visible:ring-offset-gray-900 ${className}`}
  >
    {__('Get Sky Addons Pro', 'sky-elementor-addons')}
    <Icon name="arrowRight" className="h-3.5 w-3.5" />
  </a>
);

const GetPro = () => (
  <section className="mx-auto max-w-5xl">

    {/* Header. Deliberately quiet: the table is the argument, not the banner. */}
    <div className="mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-xl">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600 dark:text-violet-400">
          {__('Free vs Pro', 'sky-elementor-addons')}
        </p>
        <h2 className="mb-3 text-3xl font-bold leading-tight tracking-tight text-gray-900 dark:text-white">
          {__('What you have, and what Pro adds', 'sky-elementor-addons')}
        </h2>
        <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {__('Every feature Pro unlocks is on this table, checked against what the plugin actually does. Nothing here is coming soon.', 'sky-elementor-addons')}
        </p>
      </div>

      <div className="shrink-0 md:text-right">
        <CTA />
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          {__('14-day money-back guarantee', 'sky-elementor-addons')}
        </p>
      </div>
    </div>

    {/* Wide content scrolls inside its own box, never the page body. */}
    <div
      role="region"
      aria-label={__('Free vs Pro comparison', 'sky-elementor-addons')}
      tabIndex={0}
      className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:border-white/10 dark:bg-gray-900"
    >
      <table className="w-full min-w-[36rem] border-collapse text-left">
        <caption className="sr-only">
          {__('Feature comparison between the free plugin and Sky Addons Pro', 'sky-elementor-addons')}
        </caption>

        <thead>
          <tr className="border-b border-gray-200 dark:border-white/10">
            <th scope="col" className="px-3 py-4 sm:px-5 text-sm font-semibold text-gray-900 dark:text-white">
              {__('Feature', 'sky-elementor-addons')}
            </th>
            <th scope="col" className="w-40 px-3 py-4 sm:px-5 text-center text-sm font-semibold text-gray-600 dark:text-gray-300">
              {__('Free', 'sky-elementor-addons')}
              <span className="mt-0.5 block text-xs font-normal text-gray-500 dark:text-gray-400" aria-hidden="true">
                {__('What you run now', 'sky-elementor-addons')}
              </span>
            </th>
            {/* The tinted column is the one being sold — it stays tinted the whole way down. */}
            <th scope="col" className="w-56 bg-violet-50/70 px-3 py-4 sm:px-5 text-center text-sm font-semibold text-violet-900 dark:bg-violet-500/10 dark:text-violet-100">
              <ProBadge className="mb-1 inline-block" />
              <span className="block text-xs font-normal text-violet-700/80 dark:text-violet-200/80" aria-hidden="true">
                {__('Everything in Free, plus', 'sky-elementor-addons')}
              </span>
            </th>
          </tr>
        </thead>

        {COMPARISON.map((group) => (
          <tbody key={group.section}>
            <tr className="border-t border-gray-200 dark:border-white/10">
              <th
                scope="rowgroup"
                colSpan={2}
                className="bg-gray-50 px-3 py-2.5 sm:px-5 text-[11px] font-bold uppercase tracking-widest text-gray-500 dark:bg-white/5 dark:text-gray-400"
              >
                {group.section}
              </th>
              <td className="bg-violet-50/70 dark:bg-violet-500/10" />
            </tr>

            {group.rows.map((row) => (
              <tr key={row.label} className="border-t border-gray-100 dark:border-white/5">
                <th scope="row" className="px-3 py-3.5 sm:px-5 text-sm font-normal text-gray-700 dark:text-gray-200">
                  {row.label}
                </th>
                <td className="px-3 py-3.5 sm:px-5 text-center">
                  <Cell value={row.free} />
                </td>
                <td className="bg-violet-50/70 px-3 py-3.5 sm:px-5 text-center dark:bg-violet-500/10">
                  <Cell value={row.pro} emphasis />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>

    {/* Closing CTA. One accent, no second gradient. */}
    <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-gray-200 bg-white px-6 py-8 text-center shadow-sm dark:border-white/10 dark:bg-gray-900">
      <h3 className="text-xl font-bold text-gray-900 dark:text-white">
        {__('Ready to build without the workarounds?', 'sky-elementor-addons')}
      </h3>
      <p className="max-w-md text-sm leading-relaxed text-gray-600 dark:text-gray-300">
        {__('Pro pays for itself the first time you ship a layout you would otherwise have written custom code for.', 'sky-elementor-addons')}
      </p>
      <CTA />
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {__('14-day money-back guarantee · Secure payment', 'sky-elementor-addons')}
      </p>
    </div>

  </section>
);

export default GetPro;
