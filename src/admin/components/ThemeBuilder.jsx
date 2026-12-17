import React, { useState, useEffect, useMemo } from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import Swal from 'sweetalert2';
import Switch from 'react-switch';

import PageHeader from './includes/PageHeader';
import ThemeBuilderModal from './ThemeBuilderModal';
import ThemeBuilderPreview from './ThemeBuilderPreview';
import {
  TYPE_META,
  TYPE_ORDER,
  typeColor,
  summarizeConditions,
  postStatusLabel,
} from './includes/themeBuilderOptions';
import Icon from "./includes/Icons";
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./includes/theme";

// Every post status the list manages. The REST collection returns `publish` only unless
// asked, which is why drafts and trashed templates never showed up here.
const FETCH_STATUSES = 'publish,future,draft,pending,private,trash';

// Which status tab a template belongs to. Only `publish` renders on the site
// (Theme_Builder::get_theme_templates()), so every other live-able status is a draft here.
const viewOf = (layout) => {
  if (layout.status === 'trash') return 'trash';
  if (layout.status === 'publish') return 'publish';
  return 'draft';
};

// title.raw (context=edit) is the text the user typed; title.rendered carries HTML entities.
const titleOf = (layout) => layout.title?.raw || layout.title?.rendered || '';

const toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 2200,
  timerProgressBar: true,
});

const ThemeBuilder = () => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [layouts, setLayouts] = useState([]);

  const [search, setSearch] = useState('');
  const [statusView, setStatusView] = useState('all'); // 'all' | 'publish' | 'draft' | 'trash'
  const [typeFilter, setTypeFilter] = useState('all');

  // Per-card in-flight action: { id, action: 'clone' | 'publish' | 'trash' | 'restore' | 'delete' }
  const [busy, setBusy] = useState(null);
  const [emptyingTrash, setEmptyingTrash] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
  const [modalLayout, setModalLayout] = useState(null);

  // Preview state — the template whose live preview is open, null when closed.
  const [previewLayout, setPreviewLayout] = useState(null);

  const config = window.SkyAddonsConfig || {};
  const proInit = !!config.pro_init;

  // ── Data ────────────────────────────────────────────────────────────────────

  const fetchLayouts = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const all = [];
      let page = 1;
      let totalPages = 1;
      do {
        const response = await apiFetch({
          path: `/wp/v2/wowdevs-hooks?per_page=100&page=${page}&context=edit&status=${FETCH_STATUSES}`,
          parse: false,
        });
        totalPages = parseInt(response.headers.get('X-WP-TotalPages'), 10) || 1;
        const data = await response.json();
        if (Array.isArray(data)) all.push(...data);
        page += 1;
      } while (page <= totalPages);
      setLayouts(all);
    } catch (e) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLayouts(); }, []);

  const replaceLayout = (updated) => {
    setLayouts((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  // ── Derived ─────────────────────────────────────────────────────────────────

  const statusCounts = useMemo(() => {
    return layouts.reduce((acc, l) => {
      const view = viewOf(l);
      acc[view] += 1;
      if (view !== 'trash') acc.all += 1;
      return acc;
    }, { all: 0, publish: 0, draft: 0, trash: 0 });
  }, [layouts]);

  const inView = useMemo(() => {
    return layouts.filter((l) => (
      statusView === 'all' ? viewOf(l) !== 'trash' : viewOf(l) === statusView
    ));
  }, [layouts, statusView]);

  const typeCounts = useMemo(() => {
    return inView.reduce((acc, l) => {
      const t = l.meta?.wowdevs_theme_builder_type || 'header';
      acc[t] = (acc[t] || 0) + 1;
      return acc;
    }, {});
  }, [inView]);

  const visibleLayouts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return inView.filter((l) => {
      const type = l.meta?.wowdevs_theme_builder_type || 'header';
      if (typeFilter !== 'all' && type !== typeFilter) return false;
      if (term && !titleOf(l).toLowerCase().includes(term)) return false;
      return true;
    });
  }, [inView, search, typeFilter]);

  const changeView = (view) => {
    setStatusView(view);
    setTypeFilter('all');
  };

  // ── Modal ───────────────────────────────────────────────────────────────────

  const openCreateModal = () => {
    setModalLayout(null);
    setModalMode('create');
    setModalOpen(true);
  };

  const openEditModal = (layout) => {
    setModalLayout(layout);
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleSaveSuccess = (savedLayout, mode) => {
    if (mode === 'create') {
      setLayouts((prev) => [savedLayout, ...prev]);
      // A new template must be visible behind the modal, whatever tab was open.
      changeView('all');
    } else {
      replaceLayout(savedLayout);
    }
  };

  // ── Actions ─────────────────────────────────────────────────────────────────

  const handleClone = (layout) => {
    if (busy) return;
    const type = layout.meta?.wowdevs_theme_builder_type || 'header';
    if (!proInit && TYPE_META[type]?.pro) {
      Swal.fire(__('Pro Feature', 'sky-elementor-addons'), __('Duplicating this template type requires the Pro version.', 'sky-elementor-addons'), 'info');
      return;
    }
    setBusy({ id: layout.id, action: 'clone' });
    apiFetch({ path: '/skyaddons/v1/clone-hook', method: 'POST', data: { id: layout.id } })
      .then((created) => {
        setLayouts((prev) => [created, ...prev]);
        toast.fire({ icon: 'success', title: __('Duplicated as a draft', 'sky-elementor-addons') });
      })
      .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not duplicate the template.', 'sky-elementor-addons'), 'error'))
      .finally(() => setBusy(null));
  };

  const handlePublish = (layout) => {
    if (busy) return;
    setBusy({ id: layout.id, action: 'publish' });
    apiFetch({ path: `/wp/v2/wowdevs-hooks/${layout.id}`, method: 'POST', data: { status: 'publish' } })
      .then((updated) => {
        replaceLayout(updated);
        const enabled = updated.meta?.wowdevs_theme_builder_status === 'enabled';
        toast.fire({
          icon: 'success',
          title: enabled
            ? __('Published. The template is live.', 'sky-elementor-addons')
            : __('Published. Turn the switch on to make it live.', 'sky-elementor-addons'),
        });
      })
      .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not publish the template.', 'sky-elementor-addons'), 'error'))
      .finally(() => setBusy(null));
  };

  const handleRestore = (layout, fromUndo = false) => {
    if (busy && !fromUndo) return;
    setBusy({ id: layout.id, action: 'restore' });
    apiFetch({ path: '/skyaddons/v1/restore-hook', method: 'POST', data: { id: layout.id } })
      .then((restored) => {
        replaceLayout(restored);
        toast.fire({
          icon: 'success',
          title: restored.status === 'publish'
            ? __('Template restored', 'sky-elementor-addons')
            : __('Template restored as a draft', 'sky-elementor-addons'),
        });
      })
      .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not restore the template.', 'sky-elementor-addons'), 'error'))
      .finally(() => setBusy(null));
  };

  // `notice` replaces the default warning text (used when the site has Trash disabled).
  const handleDeletePermanently = (layout, notice = '') => {
    Swal.fire({
      title: __('Delete permanently?', 'sky-elementor-addons'),
      // `text` is set as plain text by SweetAlert2, so a template name can never inject HTML.
      text: notice || sprintf(
        /* translators: %s: template name */
        __('"%s" will be deleted forever. This cannot be undone.', 'sky-elementor-addons'),
        titleOf(layout) || __('(no title)', 'sky-elementor-addons')
      ),
      icon: 'warning',
      showCancelButton: true,
      focusCancel: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6b7280',
      confirmButtonText: __('Delete permanently', 'sky-elementor-addons'),
      cancelButtonText: __('Cancel', 'sky-elementor-addons'),
    }).then((result) => {
      if (!result.isConfirmed) return;
      setBusy({ id: layout.id, action: 'delete' });
      apiFetch({ path: `/wp/v2/wowdevs-hooks/${layout.id}?force=true`, method: 'DELETE' })
        .then(() => {
          setLayouts((prev) => prev.filter((l) => l.id !== layout.id));
          toast.fire({ icon: 'success', title: __('Deleted permanently', 'sky-elementor-addons') });
        })
        .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('There was an error deleting the template.', 'sky-elementor-addons'), 'error'))
        .finally(() => setBusy(null));
    });
  };

  // Trash is reversible, so there is no confirm dialog: an Undo toast instead.
  const handleTrash = (layout) => {
    if (busy) return;
    const wasLive = layout.status === 'publish' && layout.meta?.wowdevs_theme_builder_status === 'enabled';
    setBusy({ id: layout.id, action: 'trash' });
    apiFetch({ path: `/wp/v2/wowdevs-hooks/${layout.id}`, method: 'DELETE' })
      .then((trashed) => {
        replaceLayout(trashed);
        Swal.fire({
          toast: true,
          position: 'bottom-end',
          icon: 'success',
          title: __('Moved to Trash', 'sky-elementor-addons'),
          text: wasLive ? __('It no longer appears on your site.', 'sky-elementor-addons') : '',
          showConfirmButton: true,
          confirmButtonText: __('Undo', 'sky-elementor-addons'),
          confirmButtonColor: '#8441A4',
          timer: 6000,
          timerProgressBar: true,
        }).then((result) => {
          if (result.isConfirmed) handleRestore(trashed, true);
        });
      })
      .catch((err) => {
        // EMPTY_TRASH_DAYS is 0 on this site: WordPress has no Trash, only permanent delete.
        if (err?.code === 'rest_trash_not_supported') {
          handleDeletePermanently(layout, __('Trash is disabled on this site, so this template will be deleted permanently.', 'sky-elementor-addons'));
          return;
        }
        Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not move the template to Trash.', 'sky-elementor-addons'), 'error');
      })
      .finally(() => setBusy(null));
  };

  const handleEmptyTrash = () => {
    const trashed = layouts.filter((l) => l.status === 'trash');
    if (!trashed.length || emptyingTrash || busy) return;
    Swal.fire({
      title: __('Empty Trash?', 'sky-elementor-addons'),
      text: sprintf(
        /* translators: %d: number of templates */
        _n('%d template will be deleted permanently. This cannot be undone.', '%d templates will be deleted permanently. This cannot be undone.', trashed.length, 'sky-elementor-addons'),
        trashed.length
      ),
      icon: 'warning',
      showCancelButton: true,
      focusCancel: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#6b7280',
      confirmButtonText: __('Empty Trash', 'sky-elementor-addons'),
      cancelButtonText: __('Cancel', 'sky-elementor-addons'),
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      setEmptyingTrash(true);
      // One core REST call per template, one at a time: each runs WordPress's own
      // delete_post capability check, and the server is never hit in a burst.
      const deletedIds = [];
      for (const layout of trashed) {
        try {
          await apiFetch({ path: `/wp/v2/wowdevs-hooks/${layout.id}?force=true`, method: 'DELETE' });
          deletedIds.push(layout.id);
        } catch (e) {
          // Counted below; keep going with the rest.
        }
      }
      setLayouts((prev) => prev.filter((l) => !deletedIds.includes(l.id)));
      setEmptyingTrash(false);

      const failed = trashed.length - deletedIds.length;
      if (failed) {
        Swal.fire(
          __('Error', 'sky-elementor-addons'),
          sprintf(
            /* translators: %d: number of templates */
            _n('%d template could not be deleted.', '%d templates could not be deleted.', failed, 'sky-elementor-addons'),
            failed
          ),
          'error'
        );
      } else {
        toast.fire({ icon: 'success', title: __('Trash emptied', 'sky-elementor-addons') });
      }
    });
  };

  const handleStatusChange = (checked, id) => {
    const next = checked ? 'enabled' : 'disabled';
    // Optimistic update
    setLayouts((prev) => prev.map((l) => (
      l.id === id ? { ...l, meta: { ...l.meta, wowdevs_theme_builder_status: next } } : l
    )));
    apiFetch({
      path: `/wp/v2/wowdevs-hooks/${id}`,
      method: 'POST',
      data: { meta: { wowdevs_theme_builder_status: next } },
    }).catch(() => {
      // Revert on failure
      setLayouts((prev) => prev.map((l) => (
        l.id === id ? { ...l, meta: { ...l.meta, wowdevs_theme_builder_status: checked ? 'disabled' : 'enabled' } } : l
      )));
      Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not update status.', 'sky-elementor-addons'), 'error');
    });
  };

  const elementorUrl = (id) => `${config.web_url}/wp-admin/post.php?post=${id}&action=elementor`;

  // ── Render ──────────────────────────────────────────────────────────────────

  const filterTypes = TYPE_ORDER.filter((t) => typeCounts[t]);
  const ready = !loading && !loadError;

  const emptyViewCopy = {
    all: {
      icon: 'layerGroup',
      title: __('No templates yet', 'sky-elementor-addons'),
      desc: __('Create a new template, or restore one from the Trash.', 'sky-elementor-addons'),
    },
    publish: {
      icon: 'circleCheck',
      title: __('No published templates', 'sky-elementor-addons'),
      desc: __('Publish a draft to show it on your site.', 'sky-elementor-addons'),
    },
    draft: {
      icon: 'fileLines',
      title: __('No drafts', 'sky-elementor-addons'),
      desc: __('Templates saved as a draft appear here. They never show on your site.', 'sky-elementor-addons'),
    },
    trash: {
      icon: 'trash',
      title: __('Trash is empty', 'sky-elementor-addons'),
      desc: __('Templates you move to Trash appear here, so you can restore them.', 'sky-elementor-addons'),
    },
  }[statusView];

  return (
    <div className="mt-6 pt-6">
      <div className="mb-12 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 shadow-sm">
        <PageHeader
          title="Theme Builder"
          desc="Create headers, footers, archives and more — then control exactly where each one appears."
        />

        <div className="p-3 md:p-6">

          {/* ── Toolbar ── */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
            <div className="relative w-full lg:max-w-xs">
              <Icon
                name="magnifyingGlass"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={__('Search templates...', 'sky-elementor-addons')}
                aria-label={__('Search templates', 'sky-elementor-addons')}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:placeholder-gray-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {statusView === 'trash' && statusCounts.trash > 0 && (
                <button
                  type="button"
                  onClick={handleEmptyTrash}
                  disabled={emptyingTrash || !!busy}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 dark:bg-gray-800 dark:text-red-400 dark:border-red-900 dark:hover:bg-red-900/30 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Icon name={emptyingTrash ? 'spinner' : 'trash'} spin={emptyingTrash} className="h-3.5 w-3.5" />
                  {__('Empty Trash', 'sky-elementor-addons')}
                </button>
              )}
              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 dark:focus:ring-purple-800 transition-colors"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                {__('Add New', 'sky-elementor-addons')}
              </button>
            </div>
          </div>

          {/* ── Status tabs + type filter pills ── */}
          {ready && layouts.length > 0 && (
            <div className="flex flex-col gap-3 mb-6">
              <StatusTabs view={statusView} counts={statusCounts} onChange={changeView} />

              {inView.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <FilterPill
                    label={__('All types', 'sky-elementor-addons')}
                    count={inView.length}
                    active={typeFilter === 'all'}
                    onClick={() => setTypeFilter('all')}
                  />
                  {filterTypes.map((t) => (
                    <FilterPill
                      key={t}
                      label={TYPE_META[t].label}
                      count={typeCounts[t]}
                      active={typeFilter === t}
                      onClick={() => setTypeFilter(t)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {ready && statusView === 'trash' && statusCounts.trash > 0 && (
            <p className="flex items-center gap-2 -mt-2 mb-5 text-xs text-gray-500 dark:text-gray-400">
              <Icon name="infoCircle" className="h-3.5 w-3.5 flex-shrink-0" />
              {__('Templates in Trash never show on your site. Restore one to use it again.', 'sky-elementor-addons')}
            </p>
          )}

          {/* ── Loading ── */}
          {loading && (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-500" />
            </div>
          )}

          {/* ── Load error ── */}
          {!loading && loadError && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-4">
                <Icon name="triangleExclamation" className="h-6 w-6 text-red-500" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">
                {__('Could not load templates', 'sky-elementor-addons')}
              </p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">
                {__('Check your connection, then try again.', 'sky-elementor-addons')}
              </p>
              <button
                type="button"
                onClick={fetchLayouts}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors"
              >
                <Icon name="arrowsRotate" className="h-3.5 w-3.5" />
                {__('Try again', 'sky-elementor-addons')}
              </button>
            </div>
          )}

          {/* ── Empty: no templates at all ── */}
          {ready && layouts.length === 0 && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
                <Icon name="layerGroup" className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">
                {__('No templates yet', 'sky-elementor-addons')}
              </p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">
                {__('Create your first header, footer or archive template to get started.', 'sky-elementor-addons')}
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                {__('Add New', 'sky-elementor-addons')}
              </button>
            </div>
          )}

          {/* ── Empty: this status tab has nothing ── */}
          {ready && layouts.length > 0 && inView.length === 0 && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                <Icon name={emptyViewCopy.icon} className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">{emptyViewCopy.title}</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">{emptyViewCopy.desc}</p>
              {statusView === 'all' && statusCounts.trash > 0 && (
                <button
                  type="button"
                  onClick={() => changeView('trash')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors"
                >
                  <Icon name="trash" className="h-3.5 w-3.5" />
                  {sprintf(
                    /* translators: %d: number of templates in Trash */
                    __('View Trash (%d)', 'sky-elementor-addons'),
                    statusCounts.trash
                  )}
                </button>
              )}
            </div>
          )}

          {/* ── Empty: filter/search yields nothing ── */}
          {ready && inView.length > 0 && visibleLayouts.length === 0 && (
            <div className="text-center py-16">
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                {__('No templates match your search or filter.', 'sky-elementor-addons')}
              </p>
            </div>
          )}

          {/* ── Cards ── */}
          {ready && visibleLayouts.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {visibleLayouts.map((layout) => {
                const type = layout.meta?.wowdevs_theme_builder_type || 'header';
                const meta = TYPE_META[type] || TYPE_META.header;
                const color = typeColor(type);
                const view = viewOf(layout);
                const trashed = view === 'trash';
                const published = view === 'publish';
                const enabled = layout.meta?.wowdevs_theme_builder_status === 'enabled';
                // Live on the site = published AND switched on. A draft never renders.
                const live = published && enabled;
                const summary = summarizeConditions(layout.meta);
                const isBusy = busy?.id === layout.id || (trashed && emptyingTrash);
                // No conditions → template renders nowhere. Flag it amber (attention), mirroring
                // the System Requirement panel's warning colour language.
                const noConditions = summary === 'No display conditions set';
                const title = titleOf(layout);

                let stateLabel = __('Disabled', 'sky-elementor-addons');
                let stateDot = 'bg-gray-300 dark:bg-gray-600';
                let stateText = 'text-gray-400 dark:text-gray-500';
                if (live) {
                  stateLabel = __('Live', 'sky-elementor-addons');
                  stateDot = 'bg-emerald-500';
                  stateText = 'text-emerald-600 dark:text-emerald-400';
                } else if (trashed) {
                  stateLabel = postStatusLabel('trash');
                  stateDot = 'bg-red-400';
                  stateText = 'text-red-500 dark:text-red-400';
                } else if (!published) {
                  stateLabel = postStatusLabel(layout.status);
                  stateDot = 'bg-amber-400';
                  stateText = 'text-amber-600 dark:text-amber-400';
                }

                return (
                  <div
                    key={layout.id}
                    className={`group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 border-l-4 rounded-xl overflow-hidden hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600 transition-all ${live ? 'border-l-emerald-500' : 'border-l-gray-200 dark:border-l-gray-600'
                      }`}
                  >
                    {/* Header zone — type tint when live, muted neutral otherwise (status color psychology) */}
                    <div className={`flex items-start justify-between gap-3 p-4 ${live ? color.soft : 'bg-gray-50 dark:bg-gray-800/40'}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-sm ${color.tile} ${live ? '' : 'opacity-40 grayscale'}`}>
                          <Icon name={meta.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className={`text-sm font-semibold truncate ${trashed ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-white'}`} title={title}>
                            {title || __('(no title)', 'sky-elementor-addons')}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded ${color.badge}`}>
                              {meta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                              <span className={`w-1.5 h-1.5 rounded-full ${stateDot}`} />
                              <span className={stateText}>{stateLabel}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* One control per state: drafts get Publish, published get the live switch. */}
                      {published && (
                        <Switch
                          checked={enabled}
                          onChange={(checked) => handleStatusChange(checked, layout.id)}
                          onColor={SWITCH_ON_COLOR}
                          onHandleColor={SWITCH_ON_HANDLE_COLOR}
                          handleDiameter={18}
                          uncheckedIcon={false}
                          checkedIcon={false}
                          boxShadow="0px 1px 4px rgba(0,0,0,0.4)"
                          height={12}
                          width={32}
                          aria-label={__('Show on site', 'sky-elementor-addons')}
                        />
                      )}
                      {!published && !trashed && (
                        <button
                          type="button"
                          onClick={() => handlePublish(layout)}
                          disabled={isBusy}
                          className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-purple-600 rounded-md hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isBusy && busy?.action === 'publish' && <Icon name="spinner" spin className="h-3 w-3" />}
                          {__('Publish', 'sky-elementor-addons')}
                        </button>
                      )}
                    </div>

                    {/* Body — condition summary (amber when nothing is targeted) */}
                    <div className="px-4 py-3">
                      <p className={`text-xs leading-relaxed flex items-start gap-1.5 ${noConditions && !trashed ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}`}>
                        <Icon
                          name={noConditions && !trashed ? "triangleExclamation" : "locationDot"}
                          className={`h-3 w-3 mt-0.5 flex-shrink-0 ${noConditions && !trashed ? 'text-amber-500' : 'text-gray-400'}`}
                        />
                        <span>{summary}</span>
                      </p>
                      {!published && !trashed && (
                        <p className="mt-1.5 text-xs leading-relaxed flex items-start gap-1.5 text-gray-400 dark:text-gray-500">
                          <Icon name="fileLines" className="h-3 w-3 mt-0.5 flex-shrink-0" />
                          <span>{__('Not on your site until published.', 'sky-elementor-addons')}</span>
                        </p>
                      )}
                    </div>

                    {trashed ? (
                      <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-gray-100 dark:border-gray-700/60 bg-gray-50/60 dark:bg-gray-800/40">
                        <button
                          type="button"
                          onClick={() => handleRestore(layout)}
                          disabled={isBusy}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Icon
                            name={isBusy && busy?.action === 'restore' ? "spinner" : "undo"}
                            spin={isBusy && busy?.action === 'restore'}
                            className="h-4 w-4"
                          />
                          {__('Restore', 'sky-elementor-addons')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePermanently(layout)}
                          disabled={isBusy}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 rounded-md hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Icon
                            name={isBusy && busy?.action === 'delete' ? "spinner" : "trash"}
                            spin={isBusy && busy?.action === 'delete'}
                            className="h-4 w-4"
                          />
                          {__('Delete Permanently', 'sky-elementor-addons')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-gray-100 dark:border-gray-700/60 bg-gray-50/60 dark:bg-gray-800/40">
                        <button
                          type="button"
                          onClick={() => openEditModal(layout)}
                          disabled={isBusy}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Icon name="pencil" className="h-4 w-4" />
                          {__('Settings', 'sky-elementor-addons')}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewLayout(layout)}
                            disabled={isBusy}
                            title={__('Live preview', 'sky-elementor-addons')}
                            aria-label={__('Live preview', 'sky-elementor-addons')}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          >
                            <Icon name="eye" className="h-4 w-4" />
                          </button>
                          <a
                            href={elementorUrl(layout.id)}
                            target="_blank"
                            rel="noreferrer"
                            title={__('Edit with Elementor', 'sky-elementor-addons')}
                            aria-label={__('Edit with Elementor', 'sky-elementor-addons')}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-md transition-colors"
                          >
                            <Icon name="arrowUpRightFromSquare" className="h-4 w-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleClone(layout)}
                            disabled={isBusy}
                            title={__('Duplicate', 'sky-elementor-addons')}
                            aria-label={__('Duplicate', 'sky-elementor-addons')}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          >
                            <Icon
                              name={isBusy && busy?.action === 'clone' ? "spinner" : "clone"}
                              spin={isBusy && busy?.action === 'clone'}
                              className="h-4 w-4"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTrash(layout)}
                            disabled={isBusy}
                            title={__('Move to Trash', 'sky-elementor-addons')}
                            aria-label={__('Move to Trash', 'sky-elementor-addons')}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          >
                            <Icon
                              name={isBusy && busy?.action === 'trash' ? "spinner" : "trash"}
                              spin={isBusy && busy?.action === 'trash'}
                              className="h-4 w-4"
                            />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>

      <ThemeBuilderModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={modalMode}
        layout={modalLayout}
        onSaveSuccess={handleSaveSuccess}
      />

      <ThemeBuilderPreview
        isOpen={!!previewLayout}
        layout={previewLayout}
        onClose={() => setPreviewLayout(null)}
      />
    </div>
  );
};

// ── Status tabs ─────────────────────────────────────────────────────────────
const StatusTabs = ({ view, counts, onChange }) => {
  const tabs = [
    { key: 'all', label: __('All', 'sky-elementor-addons') },
    { key: 'publish', label: __('Published', 'sky-elementor-addons') },
    { key: 'draft', label: __('Drafts', 'sky-elementor-addons') },
    { key: 'trash', label: __('Trash', 'sky-elementor-addons') },
  ];

  return (
    <div
      role="group"
      aria-label={__('Filter templates by status', 'sky-elementor-addons')}
      className="inline-flex flex-wrap items-center gap-1 self-start p-1 bg-gray-100 dark:bg-gray-800 rounded-lg"
    >
      {tabs.map((tab) => {
        const active = view === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${active
                ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white'
                : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
          >
            {tab.key === 'trash' && <Icon name="trash" className="h-3.5 w-3.5" />}
            {tab.label}
            <span
              className={`px-1.5 py-0.5 text-[10px] leading-none rounded-full ${active
                  ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                  : 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ── Filter pill ─────────────────────────────────────────────────────────────
const FilterPill = ({ label, count, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${active
        ? 'bg-purple-600 text-white border-purple-600'
        : 'bg-white text-gray-600 border-gray-300 hover:border-purple-400 hover:text-purple-600 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600'
      }`}
  >
    {label}
    <span className={`ml-1.5 ${active ? 'text-purple-200' : 'text-gray-400'}`}>{count}</span>
  </button>
);

export default ThemeBuilder;
