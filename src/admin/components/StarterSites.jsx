import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { __, sprintf } from "@wordpress/i18n";
import apiFetch from '@wordpress/api-fetch';
import Swal from 'sweetalert2';
import PageHeader from "./includes/PageHeader";
import Icon from "./includes/Icons";

const API = '/skyaddons/v1/starter-sites';

// Search: lower case, "&" → "and", everything else not a letter/digit → space.
const searchWords = (text) => String(text || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

// Every typed word must start a word of the kit ("plumb" → Plumber) or sit inside one ("care" → skincare).
// A trailing "s" is ignored, so "dentists" finds "dentist".
const matchesSearch = (words, terms) => terms.every((term) => {
  const stem = term.length > 3 && term.endsWith('s') ? term.slice(0, -1) : term;
  return words.some((word) => word.startsWith(stem) || (stem.length > 3 && word.includes(stem)));
});

// Elementor's import steps, in the words a site owner uses.
const STEP_LABELS = {
  'site-settings': __('Colours, fonts and theme', 'sky-elementor-addons'),
  'plugins': __('Plugins', 'sky-elementor-addons'),
  'templates': __('Templates', 'sky-elementor-addons'),
  'taxonomies': __('Categories and tags', 'sky-elementor-addons'),
  'elementor-content': __('Pages, header and footer', 'sky-elementor-addons'),
  'wp-content': __('Posts, menus and images', 'sky-elementor-addons'),
  'finalize': __('Links, forms, header and footer', 'sky-elementor-addons'),
};

const IMPORT_OPTIONS = [
  {
    key: 'settings',
    fallback: true,
    label: __('Colours and fonts', 'sky-elementor-addons'),
    desc: __('Use the global colours and fonts of the ready website. Your current ones are saved and come back when you remove the import. When off, your current theme is kept too.', 'sky-elementor-addons'),
  },
  {
    key: 'theme_parts',
    fallback: true,
    label: __('Activate header and footer', 'sky-elementor-addons'),
    desc: __('Show the imported header and footer. A header or footer you already have is switched off, not deleted.', 'sky-elementor-addons'),
  },
  {
    key: 'keep_theme',
    fallback: false,
    label: __('Keep my current theme', 'sky-elementor-addons'),
    desc: __('Ready websites are built on Hello Elementor. With another theme the result can look different from the preview.', 'sky-elementor-addons'),
  },
];

const errorText = (error) => error?.message || __('Something went wrong. Please try again.', 'sky-elementor-addons');

// Slow network (spec R13, .ai/features/starter-sites/03-slow-network.md).
const STEP_RETRY_WAIT = 10000;
const STEP_RETRY_FOR = 5 * 60 * 1000;
const STEP_MAX_RERUNS = 3;
const TRANSIENT_CODES = ['fetch_error', 'invalid_json', 'sky_import_busy', 'internal_server_error'];
const isTransient = (error) => TRANSIENT_CODES.includes(error?.code) || error?.data?.status >= 502;

const StarterSites = () => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [kits, setKits] = useState([]);
  const [categories, setCategories] = useState({});
  const [groups, setGroups] = useState([]);
  const [session, setSession] = useState(null);
  const [supported, setSupported] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [plan, setPlan] = useState('all');

  // Wizard: kit = the open one; stage = 'check' | 'importing' | 'done' | 'failed'
  const [kit, setKit] = useState(null);
  const [stage, setStage] = useState('check');
  const [requirements, setRequirements] = useState(null);
  const [options, setOptions] = useState({});
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState({ total: 0, done: [], error: '' });

  const fetchKits = useCallback(async (refresh = false) => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiFetch({ path: `${API}/kits${refresh ? '?refresh=1' : ''}` });
      setKits(Array.isArray(data.kits) ? data.kits : []);
      setCategories(data.categories || {});
      setGroups(Array.isArray(data.groups) ? data.groups : []);
      setSession(data.session || null);
      setSupported(data.supported !== false);
    } catch (error) {
      setLoadError(errorText(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKits();
  }, [fetchKits]);

  // The business type a kit is for ("Dental Clinic"); the brand name ("Larkspur") alone tells a buyer nothing.
  const industryOf = useCallback(
    (item) => (item.categories || []).map((slug) => categories[slug]).filter(Boolean).join(', ') || item.title,
    [categories]
  );

  // Filter: the few groups from the list ("Beauty & Spa"), each with the business types it covers.
  // An older list without groups falls back to one entry per business type.
  const categoryOptions = useMemo(() => {
    const options = groups.length
      ? groups.map((group) => ({ slug: group.slug, label: group.label, covers: group.categories || [] }))
      : Object.keys(categories).sort((a, b) => categories[a].localeCompare(categories[b])).map((slug) => ({ slug, label: categories[slug], covers: [slug] }));
    return options
      .map((option) => ({ ...option, count: kits.filter((item) => (item.categories || []).some((slug) => option.covers.includes(slug))).length }))
      .filter((option) => option.count > 0);
  }, [groups, categories, kits]);

  const visibleKits = useMemo(() => {
    const terms = searchWords(search);
    return kits.filter((item) => {
      const picked = categoryOptions.find((option) => option.slug === category);
      if (picked && !(item.categories || []).some((slug) => picked.covers.includes(slug))) return false;
      if (plan !== 'all' && ('pro' === plan) !== !!item.is_pro) return false;
      if (!terms.length) return true;
      return matchesSearch(searchWords([
        item.title,
        item.slug,
        industryOf(item),
        (item.categories || []).join(' '),
        (item.keywords || []).join(' '),
      ].join(' ')), terms);
    });
  }, [kits, search, category, plan, industryOf, categoryOptions]);

  const filtered = '' !== search.trim() || 'all' !== category || 'all' !== plan;
  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setPlan('all');
  };

  // ── Wizard ──────────────────────────────────────────────────────────────────

  const openWizard = async (item) => {
    setKit(item);
    setStage('check');
    setRequirements(null);
    setProgress({ total: 0, done: [], error: '' });
    setOptions(IMPORT_OPTIONS.reduce((acc, option) => ({ ...acc, [option.key]: option.fallback }), {}));
    try {
      setRequirements(await apiFetch({ path: `${API}/requirements?slug=${encodeURIComponent(item.slug)}` }));
    } catch (error) {
      setRequirements({ rows: [], can_import: false, error: errorText(error) });
    }
  };

  const closeWizard = () => {
    if (stage === 'importing') return;
    setKit(null);
  };

  const installPlugin = async (plugin) => {
    setBusy(plugin);
    try {
      setRequirements(await apiFetch({ path: `${API}/install`, method: 'POST', data: { slug: kit.slug, plugin } }));
    } catch (error) {
      Swal.fire(__('Error', 'sky-elementor-addons'), errorText(error), 'error');
    } finally {
      setBusy('');
    }
  };

  // A proxy can cut a step off while PHP keeps working, or Wi-Fi drops for a moment (spec R13):
  // wait and ask again instead of failing. "Busy" means the step is still running on the server.
  const runStep = async (onSlow) => {
    const until = Date.now() + STEP_RETRY_FOR;
    let reruns = 0;
    for (;;) {
      try {
        return await apiFetch({ path: `${API}/import/step`, method: 'POST' });
      } catch (error) {
        const busy = 'sky_import_busy' === error?.code;
        if (!isTransient(error) || Date.now() > until || (!busy && ++reruns > STEP_MAX_RERUNS)) throw error;
        onSlow();
        await new Promise((resolve) => setTimeout(resolve, STEP_RETRY_WAIT));
      }
    }
  };

  // One request per step, so a slow host never hits its time limit.
  const runSteps = async (total, done = []) => {
    let pending = total - done.length;
    const finished = [...done];
    while (pending > 0) {
      const result = await runStep(() => setProgress((prev) => ({ ...prev, slow: true })));
      if (result.step) finished.push(result.step);
      pending = result.pending;
      setProgress({ total, done: [...finished], error: '', slow: false });
      setSession(result);
    }
  };

  const startImport = async () => {
    setStage('importing');
    setProgress({ total: 0, done: [], error: '' });
    let total = 0;
    try {
      const started = await apiFetch({ path: `${API}/import`, method: 'POST', data: { slug: kit.slug, ...options } });
      total = started.pending;
      setSession(started);
      setProgress({ total, done: [], error: '' });
      await runSteps(total);
      setStage('done');
    } catch (error) {
      setProgress((prev) => ({ ...prev, total: prev.total || total, error: errorText(error) }));
      setStage('failed');
      fetchKits();
    }
  };

  const retryImport = async () => {
    setStage('importing');
    setProgress((prev) => ({ ...prev, error: '' }));
    try {
      await runSteps(progress.total, progress.done);
      setStage('done');
    } catch (error) {
      setProgress((prev) => ({ ...prev, error: errorText(error) }));
      setStage('failed');
      fetchKits();
    }
  };

  // An import that was interrupted (tab closed) continues from its next step.
  const resumeImport = async () => {
    setKit({ slug: session.slug, title: session.title });
    setRequirements({ rows: [], can_import: true });
    setStage('importing');
    const total = session.pending;
    setProgress({ total, done: [], error: '' });
    try {
      await runSteps(total);
      setStage('done');
    } catch (error) {
      setProgress({ total, done: [], error: errorText(error) });
      setStage('failed');
      fetchKits();
    }
  };

  // ── Imported site ───────────────────────────────────────────────────────────

  const removeImport = () => {
    Swal.fire({
      title: __('Remove this import?', 'sky-elementor-addons'),
      text: __('Everything the import added is deleted, and your colours, fonts, home page, menus and theme are restored. Your own content is not touched.', 'sky-elementor-addons'),
      icon: 'warning',
      input: 'checkbox',
      inputValue: 0,
      inputPlaceholder: __('Also delete imported pages I edited afterwards', 'sky-elementor-addons'),
      showCancelButton: true,
      confirmButtonColor: '#8441A4',
      cancelButtonColor: '#d33',
      confirmButtonText: __('Yes, remove it', 'sky-elementor-addons'),
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: (includeEdited) => apiFetch({ path: `${API}/remove`, method: 'POST', data: { include_edited: !!includeEdited } })
        .catch((error) => Swal.showValidationMessage(errorText(error))),
    }).then((result) => {
      if (!result.isConfirmed || !result.value) return;
      const kept = result.value.kept || [];
      setKit(null);
      fetchKits();
      Swal.fire({
        icon: 'success',
        title: __('Import removed', 'sky-elementor-addons'),
        text: kept.length
          ? sprintf(
            /* translators: %s: comma separated page titles. */
            __('These pages were kept because you edited them: %s', 'sky-elementor-addons'),
            kept.map((item) => item.title).join(', ')
          )
          : '',
      });
    });
  };

  const keepImport = () => {
    Swal.fire({
      title: __('Keep this website for good?', 'sky-elementor-addons'),
      text: __('The imported pages stay on your site as your own content. After this, "Remove this import" is no longer available.', 'sky-elementor-addons'),
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#8441A4',
      confirmButtonText: __('Yes, keep it', 'sky-elementor-addons'),
    }).then((result) => {
      if (!result.isConfirmed) return;
      apiFetch({ path: `${API}/keep`, method: 'POST' })
        .then(() => { setSession(null); setKit(null); })
        .catch((error) => Swal.fire(__('Error', 'sky-elementor-addons'), errorText(error), 'error'));
    });
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const primaryButton = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  // Card buttons: clearer hover, press and keyboard focus than the wizard buttons.
  const cardPreviewButton = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors duration-200 ease-out text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 hover:text-purple-700 hover:border-purple-400 hover:bg-purple-50 dark:hover:text-purple-200 dark:hover:border-purple-400 dark:hover:bg-purple-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800";
  const cardImportButton = "group/import inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg bg-purple-600 shadow-sm transition-[background-color,box-shadow] duration-200 ease-out hover:bg-purple-700 hover:shadow-md hover:shadow-purple-500/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none";
  const plainButton = "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors";

  const interrupted = session && session.status === 'running' && session.pending > 0 && stage !== 'importing';

  return (
    <div className="mt-10 pt-6">
      <div className="mb-12 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 shadow-sm">
      <PageHeader
        title="Starter Sites"
        desc="Import a complete ready website in one click. Nothing you already have is deleted, and one click removes the import again."
      />

      <div className="p-3 md:p-6">

        {/* ── Imported site ── */}
        {session && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 p-4 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                {interrupted
                  ? sprintf(/* translators: %s: ready website name. */ __('The import of "%s" did not finish', 'sky-elementor-addons'), session.title)
                  : sprintf(/* translators: %s: ready website name. */ __('Imported: %s', 'sky-elementor-addons'), session.title)}
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                {__('Remove or keep this import before you import another ready website.', 'sky-elementor-addons')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {interrupted && (
                <button type="button" className={primaryButton} onClick={resumeImport}>
                  <Icon name="play" className="h-3.5 w-3.5" />
                  {__('Continue import', 'sky-elementor-addons')}
                </button>
              )}
              {!interrupted && (
                <a className={plainButton} href={session.home_url} target="_blank" rel="noopener noreferrer">
                  <Icon name="arrowUpRightFromSquare" className="h-3.5 w-3.5" />
                  {__('View site', 'sky-elementor-addons')}
                </a>
              )}
              {!interrupted && (
                <button type="button" className={plainButton} onClick={keepImport}>
                  <Icon name="check" className="h-3.5 w-3.5" />
                  {__('Keep it', 'sky-elementor-addons')}
                </button>
              )}
              <button type="button" className={plainButton} onClick={removeImport}>
                <Icon name="trash" className="h-3.5 w-3.5" />
                {__('Remove this import', 'sky-elementor-addons')}
              </button>
            </div>
          </div>
        )}

        {/* ── Toolbar ── */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Icon name="magnifyingGlass" className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={__('Search by business, e.g. dentist, plumber, yoga', 'sky-elementor-addons')}
              aria-label={__('Search ready websites', 'sky-elementor-addons')}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white transition-colors focus:outline-none focus:shadow-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 dark:focus:border-purple-400"
            />
          </div>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label={__('Business type', 'sky-elementor-addons')}
            className="w-56 py-2 text-sm truncate rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white transition-colors focus:outline-none focus:shadow-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 dark:focus:border-purple-400"
          >
            <option value="all">{__('All business types', 'sky-elementor-addons')}</option>
            {categoryOptions.map((option) => (
              <option key={option.slug} value={option.slug}>{`${option.label} (${option.count})`}</option>
            ))}
          </select>
          <div className="inline-flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden" role="group" aria-label={__('Plan', 'sky-elementor-addons')}>
            {[
              ['all', __('All', 'sky-elementor-addons')],
              ['free', __('Free', 'sky-elementor-addons')],
              ['pro', __('Pro', 'sky-elementor-addons')],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={plan === value}
                onClick={() => setPlan(value)}
                className={`inline-flex items-center gap-1 px-3 py-2 text-sm font-medium border-l first:border-l-0 border-gray-300 dark:border-gray-600 transition-colors ${
                  plan === value
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                {'pro' === value && <Icon name="crown" className="h-3 w-3" />}
                {label}
              </button>
            ))}
          </div>
          <button type="button" className={plainButton} onClick={() => fetchKits(true)} disabled={loading}>
            <Icon name="arrowsRotate" className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {__('Refresh', 'sky-elementor-addons')}
          </button>
        </div>

        {!supported && !loading && (
          <p className="mb-6 p-3 text-sm rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            {__('This Elementor version cannot run the import. Please update Elementor.', 'sky-elementor-addons')}
          </p>
        )}

        {loading && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="h-64 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
            ))}
          </div>
        )}

        {!loading && loadError && (
          <div className="text-center py-16">
            <p className="text-gray-700 dark:text-gray-200 text-sm mb-4">{loadError}</p>
            <button type="button" className={primaryButton} onClick={() => fetchKits(true)}>
              {__('Try again', 'sky-elementor-addons')}
            </button>
          </div>
        )}

        {!loading && !loadError && kits.length > 0 && (
          <p className="-mt-3 mb-4 text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
            {sprintf(
              /* translators: 1: websites shown, 2: all websites. */
              __('Showing %1$d of %2$d ready websites', 'sky-elementor-addons'),
              visibleKits.length,
              kits.length
            )}
          </p>
        )}

        {!loading && !loadError && visibleKits.length === 0 && (
          <div className="text-center py-16">
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
              {__('No ready websites match your search. Try another business type, like "salon" or "cleaning".', 'sky-elementor-addons')}
            </p>
            {filtered && (
              <button type="button" className={plainButton} onClick={clearFilters}>
                {__('Clear search and filters', 'sky-elementor-addons')}
              </button>
            )}
          </div>
        )}

        {/* ── Cards ── */}
        {!loading && !loadError && visibleKits.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {visibleKits.map((item) => (
              <div
                key={item.slug}
                className="group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden transition-[border-color,box-shadow] duration-300 ease-out hover:border-purple-300 dark:hover:border-purple-500/60 hover:shadow-xl hover:shadow-purple-500/10"
              >
                <div className="relative aspect-video bg-gray-100 dark:bg-gray-700 overflow-hidden">
                  {item.thumbnail && (
                    <img src={item.thumbnail} alt={industryOf(item)} loading="lazy" className="w-full h-full object-cover object-top transform-gpu will-change-transform transition-transform duration-700 ease-out group-hover:scale-[1.03]" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                  )}
                  {item.is_pro && (
                    <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-400 text-gray-900 shadow-md ring-1 ring-black/10">
                      <Icon name="crown" className="h-3 w-3" />
                      {__('Pro', 'sky-elementor-addons')}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate" title={industryOf(item)}>{industryOf(item)}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                    {sprintf(
                      /* translators: 1: demo brand name, e.g. Larkspur. 2: number of pages. */
                      __('%1$s · %2$d pages', 'sky-elementor-addons'),
                      item.title,
                      (item.pages || []).length
                    )}
                  </p>
                  <div className="flex items-center gap-2 mt-3">
                    {item.demo_url && (
                      <a className={`${cardPreviewButton} flex-1`} href={item.demo_url} target="_blank" rel="noopener noreferrer">
                        <Icon name="eye" className="h-4 w-4" />
                        {__('Preview', 'sky-elementor-addons')}
                      </a>
                    )}
                    <button
                      type="button"
                      className={`${cardImportButton} flex-1`}
                      onClick={() => openWizard(item)}
                      disabled={!!session || !supported}
                    >
                      {__('Import', 'sky-elementor-addons')}
                      <Icon name="arrowRight" className="h-4 w-4 transform-gpu transition-transform duration-200 ease-out group-hover/import:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>

      {/* ── Wizard ── */}
      {kit && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label={`${industryOf(kit)} · ${kit.title}`}>
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-800 rounded-xl shadow-xl">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white truncate">{`${industryOf(kit)} · ${kit.title}`}</h3>
              {stage !== 'importing' && (
                <button type="button" onClick={closeWizard} aria-label={__('Close', 'sky-elementor-addons')} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                  <Icon name="xmark" className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="px-5 py-4 space-y-5">

              {/* Step 1 — requirements and options */}
              {stage === 'check' && (
                <>
                  {!requirements && (
                    <p className="text-sm text-gray-500 dark:text-gray-400">{__('Checking your site…', 'sky-elementor-addons')}</p>
                  )}

                  {requirements?.error && (
                    <p className="text-sm text-red-600 dark:text-red-400">{requirements.error}</p>
                  )}

                  {requirements && requirements.rows.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{__('What this website needs', 'sky-elementor-addons')}</h4>
                      <ul className="divide-y divide-gray-100 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-lg">
                        {requirements.rows.map((row) => (
                          <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                            <span className="flex items-center gap-2 min-w-0">
                              <Icon
                                name={row.status === 'ok' ? 'circleCheck' : 'triangleExclamation'}
                                className={`h-4 w-4 flex-shrink-0 ${row.status === 'ok' ? 'text-green-600' : 'text-amber-500'}`}
                              />
                              <span className="text-gray-900 dark:text-white font-medium">{row.label}</span>
                              <span className="text-gray-500 dark:text-gray-400 truncate" title={row.message}>{row.message}</span>
                            </span>
                            {row.status === 'action' && (
                              <button type="button" className={plainButton} onClick={() => installPlugin(row.plugin)} disabled={!!busy}>
                                {busy === row.plugin ? __('Installing…', 'sky-elementor-addons') : __('Install and activate', 'sky-elementor-addons')}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {requirements?.can_import && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">{__('Options', 'sky-elementor-addons')}</h4>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                        {__('All pages, posts, menus and images of the ready website are added to your site.', 'sky-elementor-addons')}
                      </p>
                      <div className="space-y-3">
                        {IMPORT_OPTIONS.map((option) => (
                          <label key={option.key} className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={!!options[option.key]}
                              onChange={(event) => setOptions((prev) => ({ ...prev, [option.key]: event.target.checked }))}
                            />
                            <span>
                              <span className="block text-sm font-medium text-gray-900 dark:text-white">{option.label}</span>
                              <span className="block text-xs text-gray-500 dark:text-gray-400">{option.desc}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Step 2 — progress */}
              {stage !== 'check' && (
                <div>
                  <ul className="space-y-2">
                    {progress.done.map((step) => (
                      <li key={step} className="flex items-center gap-2 text-sm text-gray-900 dark:text-white">
                        <Icon name="circleCheck" className="h-4 w-4 text-green-600" />
                        {STEP_LABELS[step] || step}
                      </li>
                    ))}
                    {stage === 'importing' && (
                      <li className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                        <Icon name="spinner" className="h-4 w-4 animate-spin" />
                        {progress.total
                          ? sprintf(
                            /* translators: 1: current step number, 2: number of steps. */
                            __('Importing, step %1$d of %2$d. Please keep this tab open.', 'sky-elementor-addons'),
                            Math.min(progress.done.length + 1, progress.total),
                            progress.total
                          )
                          : __('Downloading the ready website…', 'sky-elementor-addons')}
                      </li>
                    )}
                    {stage === 'importing' && progress.slow && (
                      <li className="text-sm text-amber-700 dark:text-amber-300">
                        {__('Slow connection — still working. Please keep this tab open.', 'sky-elementor-addons')}
                      </li>
                    )}
                  </ul>

                  {stage === 'failed' && (
                    <p className="mt-3 p-3 text-sm rounded-lg bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300">{progress.error}</p>
                  )}

                  {stage === 'done' && (
                    <p className="mt-3 p-3 text-sm rounded-lg bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-200">
                      {__('Your new website is ready. You can remove this import at any time from this screen.', 'sky-elementor-addons')}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-4 border-t border-gray-200 dark:border-gray-700">
              {stage === 'check' && (
                <>
                  <button type="button" className={plainButton} onClick={closeWizard}>{__('Cancel', 'sky-elementor-addons')}</button>
                  <button type="button" className={primaryButton} onClick={startImport} disabled={!requirements?.can_import || !!busy}>
                    {__('Import website', 'sky-elementor-addons')}
                  </button>
                </>
              )}
              {stage === 'failed' && (
                <>
                  {session && (
                    <button type="button" className={plainButton} onClick={removeImport}>{__('Remove this import', 'sky-elementor-addons')}</button>
                  )}
                  {session && session.pending > 0
                    ? <button type="button" className={primaryButton} onClick={retryImport}>{__('Try again', 'sky-elementor-addons')}</button>
                    : <button type="button" className={primaryButton} onClick={closeWizard}>{__('Close', 'sky-elementor-addons')}</button>}
                </>
              )}
              {stage === 'done' && (
                <>
                  <button type="button" className={plainButton} onClick={closeWizard}>{__('Close', 'sky-elementor-addons')}</button>
                  <a className={primaryButton} href={session?.home_url || '/'} target="_blank" rel="noopener noreferrer">
                    <Icon name="arrowUpRightFromSquare" className="h-3.5 w-3.5" />
                    {__('View site', 'sky-elementor-addons')}
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StarterSites;
