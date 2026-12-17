import React, { useState, useEffect, useMemo } from 'react';
import { __ } from "@wordpress/i18n";
import apiFetch from '@wordpress/api-fetch';
import Swal from 'sweetalert2';
import Switch from "react-switch";
import PageHeader from "./includes/PageHeader";
import CustomScriptModal from "./CustomScriptModal";
import { TYPE_META, summarizeConditions } from "./includes/customScriptsOptions";
import Icon from "./includes/Icons";
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from "./includes/theme";

// title.raw (context=edit) is the text the user typed; title.rendered carries HTML entities.
const titleOf = (script) => script.title?.raw || script.title?.rendered || '';

const CustomScripts = () => {
  const [loading, setLoading] = useState(true);
  const [scripts, setScripts] = useState([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  // Per-card in-flight action: { id, action: 'clone' | 'delete' }
  const [busy, setBusy] = useState(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
  const [modalScript, setModalScript] = useState(null);

  useEffect(() => {
    fetchScripts();
  }, []);

  // ── Data ────────────────────────────────────────────────────────────────────

  const fetchScripts = async () => {
    setLoading(true);
    try {
      const response = await apiFetch({
        path: '/wp/v2/sky-custom-scripts?per_page=100&orderby=modified&order=desc&context=edit'
      });
      setScripts(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error('Error fetching scripts:', error);
    } finally {
      setLoading(false);
    }
  };

  // ── Derived ─────────────────────────────────────────────────────────────────

  const typeCounts = useMemo(() => {
    return scripts.reduce((acc, s) => {
      const t = s.meta?.sky_script_type || 'js';
      acc[t] = (acc[t] || 0) + 1;
      return acc;
    }, {});
  }, [scripts]);

  const visibleScripts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return scripts.filter((s) => {
      const type = s.meta?.sky_script_type || 'js';
      if (typeFilter !== 'all' && type !== typeFilter) return false;
      if (term) {
        const name = titleOf(s).toLowerCase();
        if (!name.includes(term)) return false;
      }
      return true;
    });
  }, [scripts, search, typeFilter]);

  // ── Modal ───────────────────────────────────────────────────────────────────

  const openCreateModal = () => {
    setModalScript(null);
    setModalMode('create');
    setModalOpen(true);
  };

  const openEditModal = (script) => {
    setModalScript(script);
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleSaveSuccess = (saved, mode) => {
    if (mode === 'create') {
      setScripts((prev) => [saved, ...prev]);
    } else {
      setScripts((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
    }
  };

  // ── Actions ─────────────────────────────────────────────────────────────────

  const handleClone = (script) => {
    if (busy) return;
    setBusy({ id: script.id, action: 'clone' });
    apiFetch({ path: '/skyaddons/v1/clone-script', method: 'POST', data: { id: script.id } })
      .then((created) => {
        setScripts((prev) => [created, ...prev]);
        Swal.fire({ icon: 'success', title: __('Duplicated', 'sky-elementor-addons'), timer: 1400, showConfirmButton: false });
      })
      .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('Could not duplicate the script.', 'sky-elementor-addons'), 'error'))
      .finally(() => setBusy(null));
  };

  const handleDelete = (id) => {
    Swal.fire({
      title: __('Are you sure?', 'sky-elementor-addons'),
      text: __("You won't be able to revert this!", 'sky-elementor-addons'),
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#8441A4',
      cancelButtonColor: '#d33',
      confirmButtonText: __('Yes, delete it!', 'sky-elementor-addons'),
    }).then((result) => {
      if (!result.isConfirmed) return;
      setBusy({ id, action: 'delete' });
      apiFetch({ path: `/wp/v2/sky-custom-scripts/${id}?force=true`, method: 'DELETE' })
        .then(() => {
          setScripts((prev) => prev.filter((s) => s.id !== id));
          Swal.fire({ icon: 'success', title: __('Deleted', 'sky-elementor-addons'), timer: 1400, showConfirmButton: false });
        })
        .catch(() => Swal.fire(__('Error', 'sky-elementor-addons'), __('There was an error deleting the script.', 'sky-elementor-addons'), 'error'))
        .finally(() => setBusy(null));
    });
  };

  const handleStatusToggle = (checked, script) => {
    const next = checked ? 'enabled' : 'disabled';
    // Optimistic update
    setScripts((prev) => prev.map((s) => (
      s.id === script.id ? { ...s, meta: { ...s.meta, sky_script_status: next } } : s
    )));
    apiFetch({
      path: `/wp/v2/sky-custom-scripts/${script.id}`,
      method: 'POST',
      data: { meta: { sky_script_status: next } },
    }).catch(() => {
      // Revert on failure
      setScripts((prev) => prev.map((s) => (
        s.id === script.id ? { ...s, meta: { ...s.meta, sky_script_status: checked ? 'disabled' : 'enabled' } } : s
      )));
      Swal.fire(__('Error', 'sky-elementor-addons'), __('There was an error updating the script status.', 'sky-elementor-addons'), 'error');
    });
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const filterTypes = ['js', 'css'].filter((t) => typeCounts[t]);

  return (
    <div className="mt-6 pt-6">
      <div className="mb-12 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 shadow-sm">
        <PageHeader
          title="Custom Scripts & Styles"
          desc="Add custom JavaScript and CSS — then control exactly where each snippet loads."
        />

        <div className="p-3 md:p-6">

          {/* ── Toolbar ── */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-6">
            <div className="relative w-full lg:max-w-xs">
              <Icon
                name="magnifyingGlass"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={__('Search scripts...', 'sky-elementor-addons')}
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:placeholder-gray-400"
              />
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-lg hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 dark:focus:ring-purple-800 transition-colors"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              {__('Add New', 'sky-elementor-addons')}
            </button>
          </div>

          {/* ── Type filter pills ── */}
          {!loading && scripts.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              <FilterPill
                label={__('All', 'sky-elementor-addons')}
                count={scripts.length}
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

          {/* ── Loading ── */}
          {loading && (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-500" />
            </div>
          )}

          {/* ── Empty: no scripts at all ── */}
          {!loading && scripts.length === 0 && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
                <Icon name="fileLines" className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">
                {__('No custom scripts yet', 'sky-elementor-addons')}
              </p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">
                {__('Add your first JavaScript or CSS snippet to get started.', 'sky-elementor-addons')}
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

          {/* ── Empty: filter/search yields nothing ── */}
          {!loading && scripts.length > 0 && visibleScripts.length === 0 && (
            <div className="text-center py-16">
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                {__('No scripts match your search or filter.', 'sky-elementor-addons')}
              </p>
            </div>
          )}

          {/* ── Cards ── */}
          {!loading && visibleScripts.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {visibleScripts.map((script) => {
                const meta = script.meta || {};
                const type = meta.sky_script_type || 'js';
                const tm = TYPE_META[type] || TYPE_META.js;
                const position = meta.sky_script_position === 'header' ? __('Header', 'sky-elementor-addons') : __('Footer', 'sky-elementor-addons');
                const enabled = (meta.sky_script_status || 'enabled') === 'enabled';
                const scheduled = !!(meta.sky_script_start_date || meta.sky_script_end_date);
                const summary = summarizeConditions(meta);
                const isBusy = busy?.id === script.id;

                return (
                  <div
                    key={script.id}
                    className="group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600 transition-all"
                  >
                    {/* Header zone — subtle type tint */}
                    <div className={`flex items-start justify-between gap-3 p-4 ${tm.soft}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-sm ${tm.tile}`}>
                          <Icon name={tm.icon} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white truncate" title={titleOf(script)}>
                            {titleOf(script) || __('(no title)', 'sky-elementor-addons')}
                          </h4>
                          <span className={`inline-block mt-1 px-2 py-0.5 text-[11px] font-medium rounded ${tm.badge}`}>
                            {tm.short}
                          </span>
                        </div>
                      </div>
                      <Switch
                        checked={enabled}
                        onChange={(checked) => handleStatusToggle(checked, script)}
                        onColor={SWITCH_ON_COLOR}
                        onHandleColor={SWITCH_ON_HANDLE_COLOR}
                        handleDiameter={18}
                        uncheckedIcon={false}
                        checkedIcon={false}
                        boxShadow="0px 1px 4px rgba(0,0,0,0.4)"
                        height={12}
                        width={32}
                      />
                    </div>

                    {/* Body — position + condition summary */}
                    <div className="px-4 py-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                          {position}
                        </span>
                        {scheduled && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                            <Icon name="clock" className="h-3.5 w-3.5" />
                            {__('Scheduled', 'sky-elementor-addons')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed flex items-start gap-1.5">
                        <Icon name="locationDot" className="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-400" />
                        <span>{summary}</span>
                      </p>
                    </div>

                    {/* Footer — actions */}
                    <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-gray-100 dark:border-gray-700/60 bg-gray-50/60 dark:bg-gray-800/40">
                      <button
                        type="button"
                        onClick={() => openEditModal(script)}
                        disabled={isBusy}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Icon name="pencil" className="h-4 w-4" />
                        {__('Edit', 'sky-elementor-addons')}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleClone(script)}
                          disabled={isBusy}
                          title={__('Duplicate', 'sky-elementor-addons')}
                          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/30 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          <Icon
                            name={isBusy && busy.action === 'clone' ? "spinner" : "clone"}
                            spin={isBusy && busy.action === 'clone'}
                            className="h-4 w-4"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(script.id)}
                          disabled={isBusy}
                          title={__('Delete', 'sky-elementor-addons')}
                          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          <Icon
                            name={isBusy && busy.action === 'delete' ? "spinner" : "trash"}
                            spin={isBusy && busy.action === 'delete'}
                            className="h-4 w-4"
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>

      <CustomScriptModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode={modalMode}
        script={modalScript}
        onSaveSuccess={handleSaveSuccess}
      />
    </div>
  );
};

// ── Filter pill ─────────────────────────────────────────────────────────────
const FilterPill = ({ label, count, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${active
        ? 'bg-purple-600 text-white border-purple-600'
        : 'bg-white text-gray-600 border-gray-300 hover:border-purple-400 hover:text-purple-600 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600'
      }`}
  >
    {label}
    <span className={`ml-1.5 ${active ? 'text-purple-200' : 'text-gray-400'}`}>{count}</span>
  </button>
);

export default CustomScripts;
