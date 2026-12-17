// Shared Theme Builder option lists, type metadata and helpers.
// Used by ThemeBuilder.jsx (list) and ThemeBuilderModal.jsx (modal).
//
// IMPORTANT: option `value` strings must stay byte-identical to the lists in
// src/theme-builder/index.js (Gutenberg sidebar) and to what PHP reads in
// class-theme-builder.php — a value drift silently breaks condition matching.

import { __ } from '@wordpress/i18n';


// ── Condition option lists ────────────────────────────────────────────────────
export const DISPLAY_ON_OPTIONS = [
  { label: 'Entire Site',   value: 'entire_site'   },
  { label: 'All Pages',     value: 'all_pages'     },
  { label: 'All Posts',     value: 'all_posts'     },
  { label: 'Special Pages', value: 'special_pages' },
];

export const SPECIAL_PAGES_OPTIONS = [
  { label: 'Front Page',   value: 'front_page'   },
  { label: 'Blog Page',    value: 'blog_page'    },
  { label: 'Archive Page', value: 'archive_page' },
  { label: 'Search Page',  value: 'search_page'  },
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

// ── Post type scope (Single / Archive templates) ──────────────────────────────
// Stored in `wowdevs_theme_builder_post_type` and read by Template_Router.
//
// '' (absent meta) is the LEGACY scope and the default for every template that
// already exists: Single = posts, plus pages using a custom page template;
// Archive = the `post` post type only. Nothing widens on upgrade — the user has
// to pick a wider scope on purpose. Keep these values byte-identical to
// Template_Router::SCOPE_ANY and Builder_Context::get_template_post_type().
export const SCOPE_LEGACY = '';
export const SCOPE_ANY    = 'any';

export const BASE_SCOPE_OPTIONS = [
  { label: 'Default (Posts only)', value: SCOPE_LEGACY },
  { label: 'Any Post Type',        value: SCOPE_ANY    },
];

// Types that render against a post/query and therefore accept a scope.
export const SCOPED_TYPES = ['single', 'archive'];

// Post types never worth offering as a template target.
export const SCOPE_EXCLUDED_POST_TYPES = [
  'attachment',
  'elementor_library',
  'e-floating-buttons',
  'wowdevs-hooks',
  'wp_block',
  'wp_template',
  'wp_template_part',
  'wp_navigation',
  'sky_custom_template_manager',
  'sky-custom-template',
];

// ── Template type metadata ────────────────────────────────────────────────────
export const TYPE_LABELS = {
  header:       'Header',
  footer:       'Footer',
  archive:      'Archive',
  single:       'Single',
  '404':        '404',
  custom_hooks: 'Custom Hooks',
};

// Theme Builder is fully free — every type is available with no Pro gate.
// `color` keys into TYPE_COLOR_CLASSES.
export const TYPE_META = {
  header:       { label: 'Header',       icon: "windowMaximize",     color: 'blue',    pro: false, desc: "Replace your theme's header area." },
  footer:       { label: 'Footer',       icon: "windowMinimize",     color: 'indigo',  pro: false, desc: "Replace your theme's footer area." },
  archive:      { label: 'Archive',      icon: "layerGroup",         color: 'emerald', pro: false, desc: 'Design category, tag & archive listings.' },
  single:       { label: 'Single',       icon: "file",               color: 'amber',   pro: false, desc: 'Design single post & CPT layouts.' },
  '404':        { label: '404',          icon: "triangleExclamation", color: 'rose',   pro: false, desc: 'Custom design for the 404 page.' },
  custom_hooks: { label: 'Custom Hooks', icon: "code",               color: 'purple',  pro: false, desc: 'Inject a design at any WordPress hook.' },
};

export const TYPE_ORDER = ['header', 'footer', 'archive', 'single', '404', 'custom_hooks'];

// Full literal class strings — Tailwind JIT needs them spelled out, not built dynamically.
// badge: type pill · tile: solid icon square · soft: subtle tinted card header zone.
export const TYPE_COLOR_CLASSES = {
  blue:    { badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',             tile: 'bg-blue-500',    soft: 'bg-blue-50/70 dark:bg-blue-900/10'       },
  indigo:  { badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',     tile: 'bg-indigo-500',  soft: 'bg-indigo-50/70 dark:bg-indigo-900/10'   },
  emerald: { badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', tile: 'bg-emerald-500', soft: 'bg-emerald-50/70 dark:bg-emerald-900/10' },
  amber:   { badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',         tile: 'bg-amber-500',   soft: 'bg-amber-50/70 dark:bg-amber-900/10'     },
  rose:    { badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',             tile: 'bg-rose-500',    soft: 'bg-rose-50/70 dark:bg-rose-900/10'       },
  purple:  { badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',     tile: 'bg-purple-500',  soft: 'bg-purple-50/70 dark:bg-purple-900/10'   },
};

export const typeColor = (type) => TYPE_COLOR_CLASSES[TYPE_META[type]?.color] || TYPE_COLOR_CLASSES.blue;

// ── Condition summary ─────────────────────────────────────────────────────────
const toLabelMap = (options) => options.reduce((acc, o) => { acc[o.value] = o.label; return acc; }, {});

const DISPLAY_ON_LABELS = toLabelMap(DISPLAY_ON_OPTIONS);
const SPECIAL_LABELS    = toLabelMap(SPECIAL_PAGES_OPTIONS);
const ROLE_LABELS       = toLabelMap(USER_ROLES_OPTIONS);

const metaValues = (arr) => (Array.isArray(arr) ? arr : []).map((i) => i.value);
const labelsFor  = (values, map) => values.map((v) => map[v]).filter(Boolean);

/**
 * Build a short, human-readable summary of a template's display conditions.
 * Reads the stored [{value}] meta only — never writes.
 *
 * @param {object} meta - layout.meta from the REST post object
 * @returns {string} e.g. "Entire Site", "All Posts — except Front Page · Administrator"
 */
export const summarizeConditions = (meta = {}) => {
  const displayOn  = metaValues(meta.wowdevs_theme_builder_display_on).filter((v) => v !== 'special_pages');
  const special    = metaValues(meta.wowdevs_theme_builder_display_special_pages);
  const customN    = metaValues(meta.wowdevs_theme_builder_display_custom_pages).length;
  const notOn      = metaValues(meta.wowdevs_theme_builder_not_display_on).filter((v) => v !== 'special_pages');
  const notSpecial = metaValues(meta.wowdevs_theme_builder_not_display_special_pages);
  const roles      = metaValues(meta.wowdevs_theme_builder_display_roles).filter((v) => v !== 'all_users');

  const showParts = [
    ...labelsFor(displayOn, DISPLAY_ON_LABELS),
    ...labelsFor(special, SPECIAL_LABELS),
  ];
  if (customN) {
    showParts.push(`${customN} specific page${customN > 1 ? 's' : ''}`);
  }

  const exceptParts = [
    ...labelsFor(notOn, DISPLAY_ON_LABELS),
    ...labelsFor(notSpecial, SPECIAL_LABELS),
  ];

  let summary = showParts.length ? showParts.join(', ') : 'No display conditions set';
  if (exceptParts.length) {
    summary += ` — except ${exceptParts.join(', ')}`;
  }
  if (roles.length) {
    summary += ` · ${labelsFor(roles, ROLE_LABELS).join(', ')}`;
  }
  return summary;
};

// Label for a template's post status. Only `publish` renders on the site, so every
// other status reads as "not live" in the dashboard.
export const postStatusLabel = (status) => {
  switch (status) {
    case 'draft': return __('Draft', 'sky-elementor-addons');
    case 'pending': return __('Pending', 'sky-elementor-addons');
    case 'future': return __('Scheduled', 'sky-elementor-addons');
    case 'private': return __('Private', 'sky-elementor-addons');
    case 'trash': return __('In Trash', 'sky-elementor-addons');
    default: return status;
  }
};
