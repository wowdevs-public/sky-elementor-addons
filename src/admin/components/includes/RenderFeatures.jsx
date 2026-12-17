import React, { useState, useEffect, useContext, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import { __, sprintf } from "@wordpress/i18n";
import axios from 'axios';
import Swal from 'sweetalert2';
import Switch from "react-switch";
import { AppContext } from "./AppContext";
import { BRAND_GRADIENT_SOLID, ICON_TILE } from "./theme";
import Icon from "./Icons";
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./theme";


const SAVE_DEBOUNCE_MS = 2000;

// Display order for the category row. Keys match the `category` value authored
// per entry in class-sky-addons-admin.php. A category with no widgets in the
// current Free/Pro scope is hidden, so the row never shows a dead chip.
const CATEGORY_ORDER = [
  'post', 'slider', 'media', 'content', 'navigation',
  'forms', 'social', 'ecommerce', 'charts', 'interactive',
];

// One hue per category. Written out in full because Tailwind's JIT scans for
// literal class strings — building these by interpolation would ship no CSS.
// Same source the corner ribbon reads, so chip and ribbon can never disagree.
const isNew = (feature) => !!feature?.content_type?.includes('new');

const CATEGORY_LABELS = {
  post: __('Post & Loop', 'sky-elementor-addons'),
  slider: __('Slider & Carousel', 'sky-elementor-addons'),
  media: __('Media & Gallery', 'sky-elementor-addons'),
  content: __('Content', 'sky-elementor-addons'),
  navigation: __('Navigation', 'sky-elementor-addons'),
  forms: __('Forms & Login', 'sky-elementor-addons'),
  social: __('Social & Feeds', 'sky-elementor-addons'),
  ecommerce: __('eCommerce', 'sky-elementor-addons'),
  charts: __('Charts & Data', 'sky-elementor-addons'),
  interactive: __('Interactive', 'sky-elementor-addons'),
};

const Toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
  didOpen: (toast) => {
    toast.addEventListener('mouseenter', Swal.stopTimer);
    toast.addEventListener('mouseleave', Swal.resumeTimer);
  }
});

// Module scope: defining this inside RenderFeatures would create a new
// component type on every render, remounting all ~112 cards (and their
// switches) on every keystroke in the search box.
const ItemCard = React.memo(({ data, onToggle, onCategoryClick, onNewClick }) => {
  const isPro = data?.feature_type === 'pro';
  const proActive = !!SkyAddonsConfig?.pro_init;
  const isChecked = data.value === "on" && (!isPro || proActive);

  const handleSwitchChange = () => onToggle(data);

  // Two separate states, not one overloaded badge. The old corner ribbon rendered
  // both "New" and "Pro" as the same shape, so they were indistinguishable at a
  // glance. Pro still takes precedence when the licence is inactive — that is the
  // actionable fact for that user.
  const showPro = isPro && !proActive;
  const showNew = !showPro && isNew(data);

  const inUse = data?.total_used > 0;

  return (
    <div className="sky-widgets-items w-100 px-5 py-4 flex items-center gap-3 bg-white border border-gray-200 rounded-lg shadow-sm dark:bg-gray-800 dark:border-gray-700 relative"
      data-used-status={data?.total_used > 0 ? 'used' : 'unused'}
      data-widget-type={data?.feature_type}
    >
      <div className={`sa-icon-wrap text-5xl p-2.5 rounded-md ${ICON_TILE}`}>
        <i className={`sky-icon-${data.name}`}></i>
      </div>
      <div className="flex flex-col">
        <h6 className="text-l font-medium text-gray-800 dark:text-white leading-[1.3] mb-1">
          {data?.demo_url ? (
            <a href={data.demo_url} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1.5 hover:text-[#8441A4] transition-colors" title={__('View Demo', 'sky-elementor-addons')}>
              {data.label}
              <Icon name="arrowUpRightFromSquare" className="h-4 w-4 text-gray-400 group-hover:text-[#8441A4] transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          ) : (
            data.label
          )}
        </h6>
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Only when it has actually been used — "Used - 0 times" repeated on 74
              of 103 cards was noise sitting on the most valuable line. */}
          {inUse && (
            <>
            <span
              className="text-xs text-gray-500 dark:text-gray-400"
              title={__('How many times this widget is placed across your site', 'sky-elementor-addons')}
            >
              {__('Used', 'sky-elementor-addons')}{' '}
              <strong className="font-semibold text-gray-700 dark:text-gray-200">{data.total_used}</strong>{' '}
              {data.total_used === 1
                ? __('time', 'sky-elementor-addons')
                : __('times', 'sky-elementor-addons')}
            </span>
            {data?.category && (
              <span aria-hidden="true" className="text-gray-300 dark:text-gray-600 leading-none">·</span>
            )}
            </>
          )}
          {/* Clickable so the chip is navigation, not decoration. */}
          {data?.category && (
            <button
              type="button"
              onClick={() => onCategoryClick(data.category)}
              className="text-[11px] leading-none font-medium px-1.5 py-1 rounded transition-colors hover:bg-[#8441A4] hover:text-white bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
              title={sprintf(
                /* translators: %s: category name, e.g. Content */
                __('Show only %s widgets', 'sky-elementor-addons'),
                CATEGORY_LABELS[data.category] || data.category
              )}
            >
              {CATEGORY_LABELS[data.category] || data.category}
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2.5 ml-auto mr-0">
        {/* Primary brand gradient, matching the page header. Clickable, so the
            hover state means something — it filters the list to New, the same way
            the category chip below filters by category. */}
        {showNew && (
          <button
            type="button"
            onClick={onNewClick}
            className={`${BRAND_GRADIENT_SOLID} text-white hover:opacity-90 text-[10px] font-bold uppercase tracking-wide leading-none px-1.5 py-1 rounded transition-opacity`}
            title={__('Show only new widgets', 'sky-elementor-addons')}
            >
            {__('New', 'sky-elementor-addons')}
          </button>
          )}
        {showPro && (
          <span className="bg-gradient-to-r from-[#f5d180] to-[#d9a441] text-[#3a2a06] text-[10px] font-bold uppercase tracking-wide leading-none px-1.5 py-1 rounded">
            {__('Pro', 'sky-elementor-addons')}
          </span>
          )}
        <label htmlFor={`switch-${data.name}`}>
          <Switch
            checked={isChecked}
            onChange={handleSwitchChange}
            onColor={SWITCH_ON_COLOR}
            onHandleColor={SWITCH_ON_HANDLE_COLOR}
            handleDiameter={30}
            uncheckedIcon={false}
            checkedIcon={false}
            boxShadow="0px 1px 5px rgba(0, 0, 0, 0.6)"
            height={18}
            width={48}
            className="react-switch"
            id={`switch-${data.name}`}
            name={`${data.name}`}
          />
        </label>
      </div>
    </div>
  );
});

const RenderFeatures = ({ featuresType }) => {
  const { triggerRefresh, refreshKey } = useContext(AppContext);

  const [countFree, setCountFree] = useState(0);
  const [countPro, setCountPro] = useState(0);

  const [loading, setLoading] = useState(true);
  const [features, setFeatures] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [visibleFilter, setVisibleFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  // Independent of the other filters, not exclusive with them — a New widget also
  // belongs to a category and a licence tier, so "New + Unused" is a valid view.
  const [newOnly, setNewOnly] = useState(false);
  const saveTimerRef = useRef(null);
  // Latest features without putting them in handleToggle's dependency list —
  // keeps the callback identity stable so memoized cards stay memoized.
  const featuresRef = useRef(features);
  featuresRef.current = features;
  // True between a local toggle and its save landing. Blocks the refreshKey
  // refetch from overwriting a change the user just made.
  const pendingSaveRef = useRef(false);
  // Only the very first fetch may blank the grid. Every later refresh swaps the
  // data underneath silently — toggling a switch must not unmount 103 cards.
  const hasLoadedRef = useRef(false);

  // Keeps typing responsive — filtering the full list is deferred, the input
  // itself always renders the latest value.
  const deferredSearch = useDeferredValue(searchValue);

  // Search text per feature, built once per data load rather than once per feature
  // per keystroke — 118 template literals + toLowerCase() on every character typed
  // is pure waste, and none of it depends on the query.
  const searchIndex = useMemo(() => {
    const index = new Map();
    for (const f of features) {
      index.set(f.name, `${f.label} ${f.name} ${f.category || ""} ${f.tags || ""}`.toLowerCase());
    }
    return index;
  }, [features]);

  // Counts scoped to current type filter so Used/Unused badges stay accurate.
  // One pass over `features` instead of four separate .filter() calls per render.
  const { typeScopedCount, countUsed, countUnused, countNew, categoryCounts, filteredFeatures } = useMemo(() => {
    // Every token must appear somewhere, so "video slider" narrows rather than widens.
    const tokens = deferredSearch.split(/\s+/).filter(Boolean);
    let scoped = 0, used = 0, unused = 0, fresh = 0;
    const counts = {};
    const filtered = [];

    for (const feature of features) {
      const isPro = feature.feature_type === "pro";
      const matchesType =
        typeFilter === "all" ||
        (typeFilter === "free" && !isPro) ||
        (typeFilter === "pro" && isPro);

      if (matchesType) {
        scoped++;
        if (feature.total_used > 0) used++; else unused++;
        if (isNew(feature)) fresh++;
        if (feature.category) counts[feature.category] = (counts[feature.category] || 0) + 1;
      }

      const matchesUsed =
        visibleFilter === "all" ||
        (visibleFilter === "used" && feature.total_used > 0) ||
        (visibleFilter === "unused" && feature.total_used === 0);

      const matchesCategory =
        categoryFilter === "all" || feature.category === categoryFilter;

      const matchesNew = !newOnly || isNew(feature);

      // Label alone missed intent — "youtube", "faq" and "checkout" returned
      // nothing. Slug, category and the authored tags all count now. Empty query is
      // the common case, so short-circuit before touching the index.
      const matchesSearch =
        tokens.length === 0 ||
        tokens.every((t) => (searchIndex.get(feature.name) || "").includes(t));

      if (matchesType && matchesUsed && matchesCategory && matchesNew && matchesSearch) {
        filtered.push(feature);
      }
    }

    return { typeScopedCount: scoped, countUsed: used, countUnused: unused, countNew: fresh, categoryCounts: counts, filteredFeatures: filtered };
  }, [features, searchIndex, typeFilter, visibleFilter, categoryFilter, newOnly, deferredSearch]);

  const filteredCount = filteredFeatures.length;
  const hasActiveFilters = visibleFilter !== "all" || typeFilter !== "all" || categoryFilter !== "all" || newOnly || searchValue !== "";
  const isEmpty = filteredCount === 0;
  const hasUsageData = useMemo(() => features.some(f => f.total_used !== undefined), [features]);

  // Refetches on mount, and again whenever another tab reports a change
  // (refreshKey) — e.g. "Disable idle widgets" run from the Dashboard tab.
  // This tab stays mounted while hidden, so without this it would keep showing
  // whatever was true when it was first opened.
  useEffect(() => {
    // Consume the flag here, not in the save's .finally(). Both the `triggerRefresh()`
    // in .then() and the .finally() run as microtasks, so a flag cleared there is
    // already false by the time React flushes this effect — the guard never fired
    // and every toggle refetched the whole list.
    if (pendingSaveRef.current) {
      pendingSaveRef.current = false;
      return; // Our own save caused this refresh; local state is already correct.
    }

    const fetchFeatures = async () => {
      try {
        if (!hasLoadedRef.current) {
          setLoading(true);
        }

        const response = await axios.post(ajaxurl, new URLSearchParams({
          action: 'sky_addons_get_settings',
          action_type: featuresType,
          _wpnonce: SkyAddonsConfig.nonce
        }));
        if (response?.data?.success) {
          const features = Array.isArray(response?.data?.data) ? response.data.data : [];
          setFeatures(features);

          const { free, pro } = features.reduce(
            (acc, f) => { f.feature_type === 'pro' ? acc.pro++ : acc.free++; return acc; },
            { free: 0, pro: 0 }
          );

          setCountFree(free);
          setCountPro(pro);

        } else {
          Swal.fire({
            icon: 'error',
            title: __('Error', 'sky-elementor-addons'),
            text: response?.data?.data?.message || __('Unknown error', 'sky-elementor-addons')
          });
        }
      } catch (error) {
        Swal.fire({
          icon: 'error',
          title: __('Error', 'sky-elementor-addons'),
          text: error.message
        });
      } finally {
        hasLoadedRef.current = true;
        setLoading(false);
      }
    };

    fetchFeatures();
  }, [featuresType, refreshKey]);

  // Drop any pending save timer when the tab unmounts.
  useEffect(() => () => clearTimeout(saveTimerRef.current), []);

  // Saves the given feature list. Built straight from state — no hidden inputs
  // or synthetic form submit, so there is nothing to wait for the DOM to flush.
  const persistFeatures = useCallback((list, { showLoader = false } = {}) => {
    const payload = {};
    for (const feature of list) {
      payload[feature.name] = feature.value;
    }

    if (showLoader) {
      Swal.fire({
        title: __('Loading...', 'sky-elementor-addons'),
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });
    }

    fetch(window.ajaxurl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
      },
      body: new URLSearchParams({
        action: 'sky_addons_set_settings',
        action_type: featuresType,
        _wpnonce: SkyAddonsConfig.nonce,
        ...payload
      }).toString()
    })
      .then(async (response) => {
        if (!response.ok) {
          pendingSaveRef.current = false;
          const errorData = await response.json();
          console.error('Server responded with error:', errorData);
          Swal.fire({
            icon: 'error',
            title: errorData?.title || 'Error',
            text: errorData?.msg || 'An error occurred while updating feature settings.'
          });
          return;
        }
        const data = await response.json();
        if (data?.success) {
          // The effect this triggers will consume pendingSaveRef and skip the
          // refetch — local state already reflects the change.
          triggerRefresh();
          Toast.fire({
            icon: 'success',
            title: data?.data?.title,
            text: data?.data?.msg
          });
        } else {
          pendingSaveRef.current = false;
          Swal.fire({
            icon: 'error',
            title: data?.data?.title || 'Error',
            text: data?.data?.msg || 'An error occurred while updating feature settings.'
          });
        }
      })
      .catch((error) => {
        pendingSaveRef.current = false;
        console.error('Error updating feature settings:', error);
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'An error occurred while updating feature settings.'
        });
      });
  }, [featuresType, triggerRefresh]);

  const handleSearch = (event) => {
    setSearchValue(event.target.value.toLowerCase());
  };

  // Stable identity, same reason as handleToggle — the cards are memoized.
  // Stable identity, same reason as handleToggle — the cards are memoized.
  const handleNewClick = useCallback(() => setNewOnly(true), []);

  const handleCategoryClick = useCallback((cat) => {
    setCategoryFilter((prev) => (prev === cat ? "all" : cat));
  }, []);

  // Stable identity so memoized cards don't re-render when unrelated state changes.
  const handleToggle = useCallback((feature) => {
    if (feature.feature_type === 'pro' && !SkyAddonsConfig?.pro_init) {
      Swal.fire({
        icon: 'warning',
        title: __('Pro Feature', 'sky-elementor-addons'),
        text: __('This is a Pro feature. Please activate Pro to use this feature.', 'sky-elementor-addons')
      });
      return;
    }

    const nextFeatures = featuresRef.current.map((item) =>
      item.name === feature.name
        ? { ...item, value: item.value === "on" ? "off" : "on" }
        : item
    );

    setFeatures(nextFeatures);
    pendingSaveRef.current = true;

    // Debounced so rapid toggling results in a single request.
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => persistFeatures(nextFeatures), SAVE_DEBOUNCE_MS);
  }, [persistFeatures]);

  const toggleAllFeatures = (value) => {
    const visibleNames = new Set(filteredFeatures.map(f => f.name));
    const nextFeatures = features.map((feature) =>
      visibleNames.has(feature.name)
        ? { ...feature, value: value ? "on" : "off" }
        : feature
    );

    setFeatures(nextFeatures);
    pendingSaveRef.current = true;

    clearTimeout(saveTimerRef.current);
    persistFeatures(nextFeatures, { showLoader: true });
  };

  if (loading) {
    return (
      <>
        <div className="text-center">{__('Loading', 'sky-elementor-addons')}...</div>
        <div className="flex justify-center items-center h-40 mt-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div></div>
      </>
    )
  }

  return (

    <div className={`sky-addons-${featuresType}`}>
      <div className='flex flex-col md:flex-row w-100 mb-5 gap-3 md:justify-between'>
        <div className="flex flex-wrap gap-2">
          {/* Usage filters */}
          <button type="button"
            onClick={() => { setVisibleFilter("all"); setTypeFilter("all"); setNewOnly(false); }}
            className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${visibleFilter === 'all' && typeFilter === 'all' && !newOnly ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 hover:bg-blue-200'}`}
          >
            <Icon name="check" className="me-1" />
            {__('All', 'sky-elementor-addons')}
            {/* Type-scoped total — used+unused only works when total_used is tracked
                (widgets); extensions have no usage data, so count the items directly. */}
            <span className="ms-1">({typeScopedCount})</span>
          </button>
          {/* Only while there is something new to see — a permanent "New (0)"
              between releases is dead weight. */}
          {countNew > 0 && (
            <button type="button"
              onClick={() => setNewOnly((v) => !v)}
              className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${newOnly ? 'bg-amber-500 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300 hover:bg-amber-200'}`}
            >
              <Icon name="star" className="me-1" />
              {__('New', 'sky-elementor-addons')}
              <span className="ms-1">({countNew})</span>
            </button>
          )}
          {hasUsageData && (
            <>
              <button type="button"
                onClick={() => setVisibleFilter("used")}
                className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${visibleFilter === 'used' ? 'bg-green-600 text-white' : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300 hover:bg-green-200'}`}
              >
                <Icon name="clock" className="me-1" />
                {__('Used', 'sky-elementor-addons')}
                <span className="ms-1">({countUsed})</span>
              </button>
              <button type="button"
                onClick={() => setVisibleFilter("unused")}
                className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${visibleFilter === 'unused' ? 'bg-red-600 text-white' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 hover:bg-red-200'}`}
              >
                <Icon name="copy" className="me-1" />
                {__('Unused', 'sky-elementor-addons')}
                <span className="ms-1">({countUnused})</span>
              </button>
            </>
          )}

          {/* Divider */}
          <span className="self-center w-px h-5 bg-gray-200 dark:bg-gray-700 mx-0.5" />

          {/* Type filters */}
          <button type="button"
            onClick={() => setTypeFilter("free")}
            className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${typeFilter === 'free' ? 'bg-sky-600 text-white' : 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-300 hover:bg-sky-200'}`}
          >
            {__('Free', 'sky-elementor-addons')}
            <span className="ms-1">({countFree})</span>
          </button>
          {countPro > 0 && (
            <button type="button"
              onClick={() => setTypeFilter("pro")}
              className={`text-sm font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${typeFilter === 'pro' ? 'bg-purple-700 text-white' : 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300 hover:bg-purple-200'}`}
            >
              {__('Pro', 'sky-elementor-addons')}
              <span className="ms-1">({countPro})</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="search"
            className="w-full sm:w-[130px] border border-gray-200 text-sm font-medium px-2.5 py-1.5 rounded-md dark:border-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-300 dark:bg-gray-800"
            placeholder={__('Search ...', 'sky-elementor-addons')}
            value={searchValue}
            onChange={handleSearch}
          />
          <button
            type="button"
            className="bg-blue-100 text-blue-800 text-sm font-medium px-2.5 py-1.5 rounded-md dark:bg-blue-900 dark:text-blue-300 hover:bg-blue-200 whitespace-nowrap"
            onClick={() => toggleAllFeatures(true)}
          >
            <Icon name="checkDouble" className="me-1" />
            {__('Enable All', 'sky-elementor-addons')}
          </button>
          <button
            type="button"
            className="bg-red-100 text-red-800 text-sm font-medium px-2.5 py-1.5 rounded-md dark:bg-red-900 dark:text-red-300 hover:bg-red-200 whitespace-nowrap"
            onClick={() => toggleAllFeatures(false)}
          >
            <Icon name="trash" className="me-1" />
            {__('Disable All', 'sky-elementor-addons')}
          </button>
        </div>
      </div>

      {/* Category filter — only where categories are authored (widgets, not extensions).
          Chips wrap to four rows on a phone, eating half the first screen, so below `sm`
          this collapses to a native select: one line, native picker, no hidden overflow. */}
      {CATEGORY_ORDER.some((c) => categoryCounts[c]) && (
        <div className="mb-4 pt-3 border-t border-gray-100 dark:border-gray-800">
          <select
            className="sm:hidden w-full border border-gray-200 text-sm font-medium px-2.5 py-2 rounded-md dark:border-gray-700 dark:text-gray-300 dark:bg-gray-800"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={__('Filter by category', 'sky-elementor-addons')}
          >
            <option value="all">{__('All categories', 'sky-elementor-addons')}</option>
            {CATEGORY_ORDER.filter((c) => categoryCounts[c]).map((cat) => (
              <option key={cat} value={cat}>
                {`${CATEGORY_LABELS[cat] || cat} (${categoryCounts[cat]})`}
              </option>
            ))}
          </select>

          <div className="hidden sm:flex flex-wrap gap-2 items-center">
            <span className="text-sm text-gray-400 dark:text-gray-500 me-1">
              {__('Filter by', 'sky-elementor-addons')}
            </span>
            <button type="button"
              onClick={() => setCategoryFilter("all")}
              className={`text-sm font-medium px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${categoryFilter === 'all' ? 'bg-gray-700 text-white dark:bg-gray-200 dark:text-gray-900' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200'}`}
            >
              {__('All', 'sky-elementor-addons')}
            </button>
            {CATEGORY_ORDER.filter((c) => categoryCounts[c]).map((cat) => (
              <button key={cat} type="button"
                onClick={() => setCategoryFilter(categoryFilter === cat ? "all" : cat)}
                className={`text-sm font-medium px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${categoryFilter === cat ? 'bg-[#8441A4] text-white' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200'}`}
              >
                {CATEGORY_LABELS[cat] || cat}
                <span className="ms-1 opacity-70">({categoryCounts[cat]})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Result count + clear filters */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-gray-400 dark:text-gray-500">
          {__('Showing', 'sky-elementor-addons')} <strong className="text-gray-700 dark:text-gray-300">{filteredCount}</strong> / <strong className="text-gray-700 dark:text-gray-300">{features.length}</strong>
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => { setVisibleFilter("all"); setTypeFilter("all"); setCategoryFilter("all"); setNewOnly(false); setSearchValue(""); }}
            className="text-xs text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 underline underline-offset-2 transition-colors"
          >
            {__('Clear filters', 'sky-elementor-addons')}
          </button>
        )}
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-3 text-4xl text-gray-200 dark:text-gray-700">
            <Icon name="check" />
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">
            {__('No widgets match the current filters.', 'sky-elementor-addons')}
          </p>
          <button
            type="button"
            onClick={() => { setVisibleFilter("all"); setTypeFilter("all"); setCategoryFilter("all"); setNewOnly(false); setSearchValue(""); }}
            className="mt-3 text-xs text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 underline underline-offset-2"
          >
            {__('Clear filters', 'sky-elementor-addons')}
          </button>
        </div>
      ) : (
        // Capped at 3 up to 1536px: a card needs ~300px for icon + label + usage +
        // category chip + toggle without wrapping. Past 2xl there is room for a
        // fourth, which is where a 103-item list actually benefits.
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredFeatures.map((feature) => (
            <ItemCard key={feature.name} data={feature} onToggle={handleToggle} onCategoryClick={handleCategoryClick} onNewClick={handleNewClick} />
          ))}
        </div>
      )}
    </div>
  );
};

export default RenderFeatures;
