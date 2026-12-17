import React, { useState } from "react";
import { __, sprintf } from "@wordpress/i18n";
import Icon from "./includes/Icons";
import copyText from "./includes/copyText";

/**
 * Help & Support screen.
 *
 * Three jobs, in the order someone in trouble needs them: reach a human, read the
 * thing that answers it, and copy the version numbers support will ask for first.
 *
 * The FAQ answers questions about THIS plugin, checked against the code. It used to
 * hold generic licensing copy — refunds, trials, "types of licenses" — that described
 * a business we do not run and answered nothing anyone opens this tab to ask.
 *
 * The accordion is a native <details>/<summary>, so keyboard and screen-reader
 * behaviour comes for free. If you add an accordion elsewhere, copy this.
 */

// Free users get the WordPress.org forum; the wowDevs desk is for Pro customers.
const SUPPORT_URL = window.SkyAddonsConfig?.pro_init
  ? 'https://wowdevs.com/support'
  : 'https://wordpress.org/support/plugin/sky-elementor-addons/';
const DOCS_URL = 'https://skyaddons.com/docs/sky-addons/';
const VIDEOS_URL = 'https://www.youtube.com/watch?v=HF3fkZ78ueQ&list=PLdpT54-kzHzzv4dZZ_gXHt_eUueXNZZ4q';

const CHANNELS = [
  {
    icon: 'headset',
    title: __('Ask our support team', 'sky-elementor-addons'),
    description: __('Stuck on something specific? Send us the details and the version numbers below.', 'sky-elementor-addons'),
    action: __('Open a ticket', 'sky-elementor-addons'),
    href: SUPPORT_URL,
  },
  {
    icon: 'book',
    title: __('Read the documentation', 'sky-elementor-addons'),
    description: __('Every widget, extension and setting, explained — from your first widget to Theme Builder.', 'sky-elementor-addons'),
    action: __('Browse the docs', 'sky-elementor-addons'),
    href: DOCS_URL,
  },
  {
    icon: 'video',
    title: __('Watch a short tutorial', 'sky-elementor-addons'),
    description: __('Walkthroughs of the screens you use most, from the Sky Addons playlist.', 'sky-elementor-addons'),
    action: __('Open the playlist', 'sky-elementor-addons'),
    href: VIDEOS_URL,
  },
];

/**
 * Answers checked against the code, not against what sounds reassuring. If you change
 * behaviour that one of these describes, change the answer in the same commit.
 */
const FAQS = [
  {
    q: __('A Sky Addons widget is missing from the Elementor panel. What should I check?', 'sky-elementor-addons'),
    a: __('Three things, in this order: the widget is switched on under Sky Addons → Widgets, since anything toggled off is never registered with Elementor; the widget is a Pro widget and Sky Addons Pro is installed with an active license; and Elementor’s cache is stale, which Elementor → Tools → Regenerate CSS & Data clears in a few seconds.', 'sky-elementor-addons'),
  },
  {
    q: __('Will enabling a lot of widgets slow my site down?', 'sky-elementor-addons'),
    a: __('No. The Advanced tab holds an Asset Manager with three delivery modes. Auto Optimize, the default, builds one minified bundle from the widgets you actually have switched on and rebuilds it whenever that list changes. Per Widget goes further and loads a widget’s CSS and JS only on the pages where that widget appears. Widgets you never use add nothing to page weight in either mode.', 'sky-elementor-addons'),
  },
  {
    q: __('I changed a style and the front end still shows the old one. Why?', 'sky-elementor-addons'),
    a: __('Something between you and the browser is serving a cached file. Regenerate Elementor’s files under Elementor → Tools → Regenerate CSS & Data, then rebuild the Sky Addons bundle from the Advanced tab. If it persists, clear your caching plugin and your CDN — those sit in front of both.', 'sky-elementor-addons'),
  },
  {
    q: __('Can I build headers, footers and single post templates with Sky Addons?', 'sky-elementor-addons'),
    a: __('Yes. The Theme Builder tab lets you build header, footer, single, archive, 404 and search templates in Elementor and set display conditions for where each one applies. It works alongside your theme rather than replacing it.', 'sky-elementor-addons'),
  },
  {
    q: __('Where do I add my own CSS or JavaScript?', 'sky-elementor-addons'),
    a: __('The Custom Scripts tab, which is a Pro extension. Add a snippet, choose whether it loads in the header, the body or the footer, and scope it to the whole site or to specific pages. Nothing is edited in your theme files, so a theme update never wipes it out.', 'sky-elementor-addons'),
  },
  {
    q: __('What is the difference between the free version and Pro?', 'sky-elementor-addons'),
    a: __('The Get Pro tab has a full side-by-side comparison — every widget and extension Pro unlocks, and everything that is already free. Short version: the widget library, Theme Builder and the Asset Manager are free, and the advanced widgets, dynamic content and priority support are Pro.', 'sky-elementor-addons'),
  },
];

/** One question. Native <details>, so keyboard and screen readers work for free. */
const FaqItem = ({ question, answer }) => (
  <details className="group border-b border-gray-200 last:border-0 dark:border-white/10">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-gray-900 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:text-white [&::-webkit-details-marker]:hidden">
      {question}
      <Icon
        name="chevronDown"
        className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-open:rotate-180 motion-reduce:transition-none"
      />
    </summary>
    <p className="pb-4 pr-8 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
      {answer}
    </p>
  </details>
);

/** The two numbers support asks for before anything else, ready to paste. */
const VersionInfo = () => {
  const config = window.SkyAddonsConfig || {};
  const [copied, setCopied] = useState(false);

  const summary = config.pro_version
    ? sprintf(
        /* translators: 1: free plugin version. 2: Pro plugin version. */
        __('Sky Addons %1$s · Pro %2$s', 'sky-elementor-addons'),
        config.version,
        config.pro_version
      )
    : sprintf(
        /* translators: %s: free plugin version. */
        __('Sky Addons %s · Pro not installed', 'sky-elementor-addons'),
        config.version
      );

  // copyText falls back to execCommand, so this still works on plain http where
  // navigator.clipboard is undefined. The text stays selectable either way.
  const copy = () => {
    copyText(summary).then((ok) => {
      if (!ok) return;

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {__('Your versions', 'sky-elementor-addons')}
        </p>
        <p className="mt-0.5 truncate font-mono text-sm text-gray-900 dark:text-white">{summary}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 ring-1 ring-gray-200 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 motion-reduce:transition-none dark:bg-white/10 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-white/20"
      >
        <Icon name={copied ? 'check' : 'copy'} className="h-3.5 w-3.5" />
        {copied ? __('Copied', 'sky-elementor-addons') : __('Copy', 'sky-elementor-addons')}
      </button>
    </div>
  );
};

const FAQs = () => {
  return (
    <section className="mx-auto max-w-5xl">

      <div className="mb-8 max-w-xl">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-violet-600 dark:text-violet-400">
          {__('Support', 'sky-elementor-addons')}
        </p>
        <h2 className="mb-3 text-3xl font-bold leading-tight tracking-tight text-gray-900 dark:text-white">
          {__('How can we help?', 'sky-elementor-addons')}
        </h2>
        <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {__('Most questions are answered below. If yours is not, send us a ticket — including your version numbers gets you a faster answer.', 'sky-elementor-addons')}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {CHANNELS.map((channel) => (
          <a
            key={channel.icon}
            href={channel.href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col rounded-2xl border border-gray-200 bg-white p-5 no-underline shadow-sm transition-colors hover:border-violet-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 motion-reduce:transition-none dark:border-white/10 dark:bg-gray-900 dark:hover:border-violet-400/40"
          >
            <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-300">
              <Icon name={channel.icon} className="h-5 w-5" />
            </span>
            <h3 className="mb-1.5 text-sm font-semibold text-gray-900 dark:text-white">
              {channel.title}
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {channel.description}
            </p>
            <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-400">
              {channel.action}
              <Icon name="arrowUpRightFromSquare" className="h-3 w-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </span>
          </a>
        ))}
      </div>

      <div className="mb-6">
        <VersionInfo />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-gray-900">
        <div className="mb-2 flex items-center gap-2.5">
          <Icon name="circleQuestion" className="h-5 w-5 text-gray-400" />
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {__('Common questions', 'sky-elementor-addons')}
          </h3>
        </div>

        <div>
          {FAQS.map((faq) => (
            <FaqItem key={faq.q} question={faq.q} answer={faq.a} />
          ))}
        </div>
      </div>

    </section>
  );
};

export default FAQs;
