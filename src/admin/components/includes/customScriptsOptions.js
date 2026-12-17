// Shared Custom Scripts option lists, type metadata and helpers.
// Used by CustomScripts.jsx (list) and CustomScriptModal.jsx (modal).
//
// IMPORTANT: option `value` strings must stay byte-identical to what PHP reads in
// class-custom-scripts-loader.php — a value drift silently breaks conditional loading.
// Condition meta is stored as plain string arrays (e.g. ['entire_site']) — NOT
// [{value}] objects. Do not change the format.

import { __ } from '@wordpress/i18n';

// ── Condition option lists ────────────────────────────────────────────────────
export const DISPLAY_ON_OPTIONS = [
  { label: 'Entire Site',   value: 'entire_site'   },
  { label: 'All Pages',     value: 'all_pages'     },
  { label: 'All Posts',     value: 'all_posts'     },
  { label: 'Special Pages', value: 'special_pages' },
  { label: 'Custom Pages',  value: 'custom_pages'  },
];

export const SPECIAL_PAGES_OPTIONS = [
  { label: 'Front Page',   value: 'front_page'   },
  { label: 'Blog Page',    value: 'blog_page'    },
  { label: 'Archive Page', value: 'archive_page' },
  { label: '404 Page',     value: '404_page'     },
];

export const USER_ROLES_OPTIONS = [
  { label: 'All Users',     value: 'all_users'     },
  { label: 'Logged In',     value: 'logged_in'     },
  { label: 'Logged Out',    value: 'logged_out'    },
  { label: 'Administrator', value: 'administrator' },
  { label: 'Editor',        value: 'editor'        },
  { label: 'Author',        value: 'author'        },
  { label: 'Contributor',   value: 'contributor'   },
  { label: 'Subscriber',    value: 'subscriber'    },
];

// ── Script type metadata ──────────────────────────────────────────────────────
// Full literal Tailwind class strings — JIT needs them spelled out, not built dynamically.
export const TYPE_META = {
  js: {
    label: 'JavaScript', short: 'JS', icon: "code",
    tile:  'bg-amber-500',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    soft:  'bg-amber-50/70 dark:bg-amber-900/10',
    desc:  'Run custom JavaScript in the header or footer.',
  },
  css: {
    label: 'CSS', short: 'CSS', icon: "fileCode",
    tile:  'bg-blue-500',
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    soft:  'bg-blue-50/70 dark:bg-blue-900/10',
    desc:  'Add custom CSS styles across your site.',
  },
};

export const TYPE_ORDER = ['js', 'css'];

// ── Condition summary ─────────────────────────────────────────────────────────
const DISPLAY_LABELS = {
  entire_site:   'Entire Site',
  all_pages:     'All Pages',
  all_posts:     'All Posts',
  special_pages: 'Special Pages',
  custom_pages:  'Custom Pages',
};
const SPECIAL_LABELS = {
  front_page:   'Front Page',
  blog_page:    'Blog Page',
  archive_page: 'Archive Page',
  '404_page':   '404 Page',
};

/**
 * Build a short, human-readable summary of a script's load conditions.
 * Reads the stored plain string-array meta only — never writes.
 *
 * @param {object} meta - script.meta from the REST post object
 * @returns {string}
 */
export const summarizeConditions = (meta = {}) => {
  const displayOn = meta.sky_script_display_on || [];
  if (displayOn.length === 0) {
    return __('Loads everywhere', 'sky-elementor-addons');
  }

  const on      = displayOn.filter((v) => v !== 'special_pages' && v !== 'custom_pages');
  const special = meta.sky_script_display_special_pages || [];
  const customN = (meta.sky_script_display_custom_pages || []).length;

  const parts = [
    ...on.map((v) => DISPLAY_LABELS[v]).filter(Boolean),
    ...special.map((v) => SPECIAL_LABELS[v]).filter(Boolean),
  ];
  if (customN) {
    parts.push(`${customN} ${customN > 1 ? __('pages', 'sky-elementor-addons') : __('page', 'sky-elementor-addons')}`);
  }

  const except = [
    ...(meta.sky_script_not_display_on || [])
      .filter((v) => v !== 'special_pages' && v !== 'custom_pages')
      .map((v) => DISPLAY_LABELS[v]).filter(Boolean),
    ...(meta.sky_script_not_display_special_pages || []).map((v) => SPECIAL_LABELS[v]).filter(Boolean),
  ];

  let summary = parts.length ? parts.join(', ') : __('Loads everywhere', 'sky-elementor-addons');
  if (except.length) {
    summary += ` — ${__('except', 'sky-elementor-addons')} ${except.join(', ')}`;
  }
  return summary;
};
