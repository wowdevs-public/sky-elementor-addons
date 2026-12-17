import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { __, _n, sprintf } from '@wordpress/i18n';

import PageHeader from './includes/PageHeader';
import Icon from './includes/Icons';
import EntryModal from '../form-entries/EntryModal';
import SettingsModal from '../form-entries/SettingsModal';
import { listEntries, bulkEntries, emptyTrash, resendEntries, exportEntries } from '../form-entries/api';
import {
  BTN, BTN_DANGER, INPUT, DeliveryChips, StatusTabs, Pagination, toast, toastError, confirmDanger,
} from '../form-entries/parts';

/**
 * Form Entries — Form Builder submissions saved by Sky Addons Pro.
 * Spec: sky-elementor-addons-pro/.ai/features/form-entries/00-spec.md
 *
 * All filtering, sorting and paging happen on the server; this screen only holds the filter state.
 * Every value is rendered as React text, never as HTML.
 */

const PER_PAGE_KEY = 'SkyAddonsFormEntriesPerPage';
const MAX_RESEND = 50;

const initialFilters = () => {
  const stored = parseInt(window.localStorage.getItem(PER_PAGE_KEY), 10);
  return {
    status: 'all',
    form: '',
    search: '',
    date_from: '',
    date_to: '',
    order: 'desc',
    page: 1,
    per_page: [10, 20, 50, 100].indexOf(stored) > -1 ? stored : 20,
  };
};

const FormEntries = () => {
  const [filters, setFilters] = useState(initialFilters);
  const [searchInput, setSearchInput] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState('');
  const [openId, setOpenId] = useState(null);
  // Prev/next walk the page as it was when the modal opened: opening an unread entry marks it
  // read, and in the Unread tab the refreshed list would no longer contain it.
  const [modalIds, setModalIds] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const seq = useRef(0);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const hasFilters = !!(filters.form || filters.search || filters.date_from || filters.date_to);

  // ── Data ────────────────────────────────────────────────────────────────────
  const fetchList = useCallback(async ({ quiet = false } = {}) => {
    const id = ++seq.current;
    const current = filtersRef.current;
    if (!quiet) setLoading(true);

    try {
      const res = await listEntries(current);
      if (id !== seq.current) return;

      setData(res);
      setError('');
      setSelected((prev) => prev.filter((x) => res.rows.some((row) => row.id === x)));

      // The server clamps a page past the end (e.g. after deleting the last rows).
      if (res.page !== current.page) {
        setFilters((prev) => ({ ...prev, page: res.page }));
      }

      // Unfiltered counts are site-wide: keep the tab badge in step.
      if (!current.form && !current.search && !current.date_from && !current.date_to) {
        window.dispatchEvent(new CustomEvent('skyaddons:form-entries-unread', { detail: res.counts.unread }));
      }
    } catch (e) {
      if (id === seq.current) setError(e.message);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => { fetchList(); }, [filters, fetchList]);

  // Stable, so the entry modal can refresh the list without re-running its own effects.
  const refresh = useCallback(() => fetchList({ quiet: true }), [fetchList]);

  // Debounced search.
  useEffect(() => {
    const term = searchInput.trim();
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.search === term ? prev : { ...prev, search: term, page: 1 }));
      setSelected([]);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const update = (patch) => {
    setSelected([]);
    setFilters((prev) => ({ ...prev, page: 1, ...patch }));
  };

  const clearFilters = () => {
    setSearchInput('');
    update({ form: '', search: '', date_from: '', date_to: '' });
  };

  // ── Selection ───────────────────────────────────────────────────────────────
  const rows = data ? data.rows : [];
  const pageIds = useMemo(() => rows.map((row) => row.id), [rows]);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.indexOf(id) > -1);
  const someSelected = selected.length > 0 && !allSelected;
  const selectAllRef = useRef(null);

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const toggleAll = () => setSelected(allSelected ? [] : pageIds);
  const toggleOne = (id) => setSelected((prev) => (prev.indexOf(id) > -1 ? prev.filter((x) => x !== id) : [...prev, id]));

  // ── Actions ─────────────────────────────────────────────────────────────────
  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy('');
    }
  };

  const bulkMessages = {
    read: __('Marked as read', 'sky-elementor-addons'),
    unread: __('Marked as unread', 'sky-elementor-addons'),
    star: __('Starred', 'sky-elementor-addons'),
    unstar: __('Unstarred', 'sky-elementor-addons'),
    trash: __('Moved to Trash', 'sky-elementor-addons'),
    restore: __('Restored', 'sky-elementor-addons'),
    delete: __('Deleted permanently', 'sky-elementor-addons'),
  };

  const doBulk = async (op) => {
    if (!selected.length) return;

    if (op === 'delete') {
      const ok = await confirmDanger(
        sprintf(
          /* translators: %d: number of entries */
          _n('Delete %d entry permanently?', 'Delete %d entries permanently?', selected.length, 'sky-elementor-addons'),
          selected.length
        ),
        __('This cannot be undone.', 'sky-elementor-addons'),
        __('Delete permanently', 'sky-elementor-addons')
      );
      if (!ok) return;
    }

    run(op, async () => {
      await bulkEntries(selected, op);
      toast.fire({ icon: 'success', title: bulkMessages[op] });
      setSelected([]);
      await fetchList({ quiet: true });
    });
  };

  const doResend = async () => {
    const ids = selected.slice(0, MAX_RESEND);
    const ok = await confirmDanger(
      sprintf(
        /* translators: %d: number of emails */
        _n('Send %d notification email again?', 'Send %d notification emails again?', ids.length, 'sky-elementor-addons'),
        ids.length
      ),
      selected.length > MAX_RESEND
        ? sprintf(
          /* translators: %d: limit */
          __('Only the first %d selected entries are sent at a time.', 'sky-elementor-addons'),
          MAX_RESEND
        )
        : __('Each email goes to the form’s current recipient.', 'sky-elementor-addons'),
      __('Send', 'sky-elementor-addons')
    );
    if (!ok) return;

    run('resend', async () => {
      const result = await resendEntries(ids);
      if (result.failed) {
        toastError(new Error(sprintf(
          /* translators: 1: sent count, 2: failed count */
          __('%1$d sent, %2$d failed. Check your SMTP settings.', 'sky-elementor-addons'),
          result.sent,
          result.failed
        )));
      } else {
        toast.fire({
          icon: 'success',
          title: sprintf(
            /* translators: %d: number of emails */
            _n('%d email sent', '%d emails sent', result.sent, 'sky-elementor-addons'),
            result.sent
          ),
        });
      }
      await fetchList({ quiet: true });
    });
  };

  const doExport = () => run('export', async () => {
    await exportEntries(filtersRef.current, selected);
  });

  const doEmptyTrash = async () => {
    const ok = await confirmDanger(
      __('Empty Trash?', 'sky-elementor-addons'),
      __('Every entry in Trash is deleted permanently. This cannot be undone.', 'sky-elementor-addons'),
      __('Empty Trash', 'sky-elementor-addons')
    );
    if (!ok) return;

    run('empty', async () => {
      const result = await emptyTrash();
      toast.fire({
        icon: 'success',
        title: sprintf(
          /* translators: %d: number of entries */
          _n('%d entry deleted', '%d entries deleted', result.deleted, 'sky-elementor-addons'),
          result.deleted
        ),
      });
      await fetchList({ quiet: true });
    });
  };

  const toggleStar = (row) => {
    const next = !row.starred;
    setData((prev) => ({ ...prev, rows: prev.rows.map((r) => (r.id === row.id ? { ...r, starred: next } : r)) }));
    bulkEntries([row.id], next ? 'star' : 'unstar')
      .then(() => fetchList({ quiet: true }))
      .catch((e) => {
        setData((prev) => ({ ...prev, rows: prev.rows.map((r) => (r.id === row.id ? { ...r, starred: !next } : r)) }));
        toastError(e);
      });
  };

  const openEntry = (id) => {
    setModalIds(pageIds);
    setOpenId(id);
  };

  const openRow = (e, id) => {
    if (e.target.closest('input, button, a, label')) return;
    openEntry(id);
  };

  const closeModal = useCallback(() => setOpenId(null), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // ── Render helpers ──────────────────────────────────────────────────────────
  const inTrash = filters.status === 'trash';
  const counts = data ? data.counts : null;
  const forms = data ? data.forms : [];
  const formMissing = filters.form && !forms.some((f) => f.key === filters.form);
  const neverAnyEntry = data && !hasFilters && counts.all === 0 && counts.trash === 0;

  const emptyCopy = hasFilters
    ? { icon: 'magnifyingGlass', title: __('No entries match your filters', 'sky-elementor-addons'), desc: __('Try another search, form or date range.', 'sky-elementor-addons') }
    : {
      all: { icon: 'inbox', title: __('No entries', 'sky-elementor-addons'), desc: __('Entries you move to Trash are kept there until you delete them.', 'sky-elementor-addons') },
      unread: { icon: 'checkDouble', title: __('All caught up', 'sky-elementor-addons'), desc: __('There are no unread entries.', 'sky-elementor-addons') },
      starred: { icon: 'star', title: __('No starred entries', 'sky-elementor-addons'), desc: __('Star an entry to find it quickly. Starred entries are never deleted automatically.', 'sky-elementor-addons') },
      trash: { icon: 'trash', title: __('Trash is empty', 'sky-elementor-addons'), desc: __('Entries you move to Trash appear here, so you can restore them.', 'sky-elementor-addons') },
    }[filters.status] || { icon: 'inbox', title: __('No entries', 'sky-elementor-addons'), desc: '' };

  const bulkButtons = inTrash
    ? [
      { op: 'restore', icon: 'undo', label: __('Restore', 'sky-elementor-addons') },
    ]
    : [
      { op: 'read', icon: 'eye', label: __('Mark read', 'sky-elementor-addons') },
      { op: 'unread', icon: 'eyeSlash', label: __('Mark unread', 'sky-elementor-addons') },
      { op: 'star', icon: 'star', label: __('Star', 'sky-elementor-addons') },
      { op: 'unstar', icon: 'minus', label: __('Unstar', 'sky-elementor-addons') },
    ];

  return (
    <div className="mt-6 pt-6">
      <div className="mb-12 relative flex flex-col bg-clip-border rounded-xl bg-white dark:bg-gray-900 text-gray-700 shadow-sm">
        <PageHeader
          title="Form Entries"
          desc="Every Form Builder submission, saved in your database — even when the email or webhook fails."
        />

        <div className="p-3 md:p-6">

          {/* ── Toolbar ── */}
          <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between mb-5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:flex-wrap xl:items-end flex-1">
              <div className="relative xl:w-64">
                <Icon name="magnifyingGlass" className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={__('Search entries…', 'sky-elementor-addons')}
                  aria-label={__('Search entries', 'sky-elementor-addons')}
                  maxLength={200}
                  className={`${INPUT} pl-9`}
                />
              </div>

              <select
                value={filters.form}
                onChange={(e) => update({ form: e.target.value })}
                aria-label={__('Filter by form', 'sky-elementor-addons')}
                className={`${INPUT} xl:w-56`}
              >
                <option value="">{__('All forms', 'sky-elementor-addons')}</option>
                {forms.map((f) => (
                  <option key={f.key} value={f.key}>{`${f.name} (${f.count})`}</option>
                ))}
                {formMissing && <option value={filters.form}>{__('(deleted form)', 'sky-elementor-addons')}</option>}
              </select>

              <label className="flex flex-col gap-1 text-[11px] text-gray-500 dark:text-gray-400 xl:w-40">
                {__('From', 'sky-elementor-addons')}
                <input
                  type="date"
                  value={filters.date_from}
                  max={filters.date_to || undefined}
                  onChange={(e) => update({ date_from: e.target.value })}
                  className={INPUT}
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-gray-500 dark:text-gray-400 xl:w-40">
                {__('To', 'sky-elementor-addons')}
                <input
                  type="date"
                  value={filters.date_to}
                  min={filters.date_from || undefined}
                  onChange={(e) => update({ date_to: e.target.value })}
                  className={INPUT}
                />
              </label>

              {hasFilters && (
                <button type="button" className={`${BTN} xl:self-end`} onClick={clearFilters}>
                  <Icon name="xmark" className="h-3.5 w-3.5" />
                  {__('Clear filters', 'sky-elementor-addons')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {inTrash && counts && counts.trash > 0 && (
                <button type="button" className={BTN_DANGER} disabled={!!busy} onClick={doEmptyTrash}>
                  <Icon name={busy === 'empty' ? 'spinner' : 'trash'} spin={busy === 'empty'} className="h-3.5 w-3.5" />
                  {__('Empty Trash', 'sky-elementor-addons')}
                </button>
              )}
              <button
                type="button"
                className={BTN}
                disabled={!!busy || !data || data.total === 0}
                onClick={doExport}
                title={selected.length ? __('Export the selected entries to CSV', 'sky-elementor-addons') : __('Export every entry that matches the filters to CSV', 'sky-elementor-addons')}
              >
                <Icon name={busy === 'export' ? 'spinner' : 'download'} spin={busy === 'export'} className="h-3.5 w-3.5" />
                {selected.length
                  ? sprintf(
                    /* translators: %d: number of selected entries */
                    __('Export selected (%d)', 'sky-elementor-addons'),
                    selected.length
                  )
                  : __('Export CSV', 'sky-elementor-addons')}
              </button>
              <button type="button" className={BTN} onClick={() => setSettingsOpen(true)} aria-label={__('Settings', 'sky-elementor-addons')} title={__('Settings', 'sky-elementor-addons')}>
                <Icon name="slidersHorizontal" className="h-3.5 w-3.5" />
                {__('Settings', 'sky-elementor-addons')}
              </button>
            </div>
          </div>

          {/* ── Status tabs ── */}
          {data && !neverAnyEntry && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
              <StatusTabs view={filters.status} counts={counts} onChange={(status) => update({ status })} />
              {loading && <Icon name="spinner" spin className="h-4 w-4 text-purple-500" />}
            </div>
          )}

          {/* ── Bulk bar ── */}
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-3 px-3 py-2 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900/40">
              <span className="text-xs font-semibold text-purple-700 dark:text-purple-300 mr-1">
                {sprintf(
                  /* translators: %d: number of selected entries */
                  _n('%d selected', '%d selected', selected.length, 'sky-elementor-addons'),
                  selected.length
                )}
              </span>
              {bulkButtons.map((b) => (
                <button key={b.op} type="button" className={BTN} disabled={!!busy} onClick={() => doBulk(b.op)}>
                  <Icon name={busy === b.op ? 'spinner' : b.icon} spin={busy === b.op} className="h-3.5 w-3.5" />
                  {b.label}
                </button>
              ))}
              {!inTrash && (
                <button type="button" className={BTN} disabled={!!busy} onClick={doResend}>
                  <Icon name={busy === 'resend' ? 'spinner' : 'send'} spin={busy === 'resend'} className="h-3.5 w-3.5" />
                  {__('Resend email', 'sky-elementor-addons')}
                </button>
              )}
              {inTrash ? (
                <button type="button" className={`${BTN_DANGER} sm:ml-auto`} disabled={!!busy} onClick={() => doBulk('delete')}>
                  <Icon name="trash" className="h-3.5 w-3.5" />
                  {__('Delete permanently', 'sky-elementor-addons')}
                </button>
              ) : (
                <button type="button" className={`${BTN_DANGER} sm:ml-auto`} disabled={!!busy} onClick={() => doBulk('trash')}>
                  <Icon name="trash" className="h-3.5 w-3.5" />
                  {__('Move to Trash', 'sky-elementor-addons')}
                </button>
              )}
              <button type="button" className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 px-2" onClick={() => setSelected([])}>
                {__('Clear', 'sky-elementor-addons')}
              </button>
            </div>
          )}

          {/* ── First load ── */}
          {!data && loading && (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-500" />
            </div>
          )}

          {/* ── Error ── */}
          {error && (
            <div className="text-center py-12">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-4">
                <Icon name="triangleExclamation" className="h-6 w-6 text-red-500" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">{__('Could not load entries', 'sky-elementor-addons')}</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">{error}</p>
              <button type="button" className={BTN} onClick={() => fetchList()}>
                <Icon name="arrowsRotate" className="h-3.5 w-3.5" />
                {__('Try again', 'sky-elementor-addons')}
              </button>
            </div>
          )}

          {/* ── Never any entry ── */}
          {!error && neverAnyEntry && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-4">
                <Icon name="inbox" className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">{__('No entries yet', 'sky-elementor-addons')}</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm max-w-md mx-auto">
                {__('When someone submits a Sky Form Builder form, the entry is saved here first — so you never lose a lead, even if the email fails.', 'sky-elementor-addons')}
              </p>
            </div>
          )}

          {/* ── Empty view ── */}
          {!error && data && !neverAnyEntry && rows.length === 0 && (
            <div className="text-center py-16">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                <Icon name={emptyCopy.icon} className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-gray-700 dark:text-gray-200 text-base font-semibold mb-1">{emptyCopy.title}</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-5">{emptyCopy.desc}</p>
              {hasFilters && (
                <button type="button" className={BTN} onClick={clearFilters}>
                  <Icon name="xmark" className="h-3.5 w-3.5" />
                  {__('Clear filters', 'sky-elementor-addons')}
                </button>
              )}
            </div>
          )}

          {/* ── Table ── */}
          {!error && rows.length > 0 && (
            <>
              <div className={`overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg transition-opacity ${loading ? 'opacity-60' : ''}`}>
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800 text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    <tr>
                      <th scope="col" className="w-10 px-3 py-3">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleAll}
                          aria-label={__('Select all entries on this page', 'sky-elementor-addons')}
                          className="rounded border-gray-300"
                        />
                      </th>
                      <th scope="col" className="w-8 px-1 py-3"><span className="sr-only">{__('Star', 'sky-elementor-addons')}</span></th>
                      <th scope="col" className="px-3 py-3 font-semibold">{__('Form', 'sky-elementor-addons')}</th>
                      <th scope="col" className="px-3 py-3 font-semibold">{__('Entry', 'sky-elementor-addons')}</th>
                      <th scope="col" className="px-3 py-3 font-semibold">{__('Delivery', 'sky-elementor-addons')}</th>
                      <th scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => update({ order: filters.order === 'desc' ? 'asc' : 'desc' })}
                          className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-purple-600"
                          aria-label={filters.order === 'desc' ? __('Sort oldest first', 'sky-elementor-addons') : __('Sort newest first', 'sky-elementor-addons')}
                        >
                          {__('Date', 'sky-elementor-addons')}
                          <Icon name={filters.order === 'desc' ? 'chevronDown' : 'circleArrowUp'} className="h-3 w-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {rows.map((row) => {
                      const unread = row.status === 'unread';
                      const isSelected = selected.indexOf(row.id) > -1;
                      return (
                        <tr
                          key={row.id}
                          onClick={(e) => openRow(e, row.id)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-purple-50/70 dark:bg-purple-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800/60'}`}
                        >
                          <td className="px-3 py-3 align-top">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleOne(row.id)}
                              aria-label={sprintf(
                                /* translators: %d: entry number */
                                __('Select entry #%d', 'sky-elementor-addons'),
                                row.id
                              )}
                              className="rounded border-gray-300"
                            />
                          </td>
                          <td className="px-1 py-3 align-top">
                            {!inTrash && (
                              <button
                                type="button"
                                onClick={() => toggleStar(row)}
                                aria-pressed={row.starred}
                                aria-label={row.starred ? __('Unstar', 'sky-elementor-addons') : __('Star', 'sky-elementor-addons')}
                                className={`${row.starred ? 'text-amber-400' : 'text-gray-300 hover:text-amber-400 dark:text-gray-600'} transition-colors`}
                              >
                                <Icon name="star" className={`h-4 w-4 ${row.starred ? 'fill-current' : ''}`} />
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-3 align-top max-w-[14rem]">
                            <button
                              type="button"
                              onClick={() => openEntry(row.id)}
                              className={`flex items-center gap-2 text-left truncate max-w-full ${unread ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'} hover:text-purple-600`}
                            >
                              {unread && <span className="w-2 h-2 rounded-full bg-purple-600 flex-shrink-0" aria-label={__('Unread', 'sky-elementor-addons')} />}
                              <span className="truncate">{row.form_name}</span>
                            </button>
                            <span className="block text-[11px] text-gray-400 mt-0.5">#{row.id}</span>
                          </td>
                          <td className="px-3 py-3 align-top min-w-[16rem]">
                            {row.preview.length === 0 && <span className="text-gray-400 italic text-xs">{__('(empty)', 'sky-elementor-addons')}</span>}
                            {row.preview.map((p, i) => (
                              <div key={i} className={`text-xs truncate max-w-md ${i === 0 && unread ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>
                                <span className="text-gray-400">{p.label}: </span>{p.value}
                              </div>
                            ))}
                          </td>
                          <td className="px-3 py-3 align-top">
                            <DeliveryChips mail={row.mail_status} webhook={row.webhook_status} />
                          </td>
                          <td className="px-3 py-3 align-top text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap" title={row.created_at}>
                            {row.created_local}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={data.page}
                pages={data.pages}
                total={data.total}
                perPage={data.per_page}
                onPage={(page) => { setSelected([]); setFilters((prev) => ({ ...prev, page })); }}
                onPerPage={(perPage) => {
                  window.localStorage.setItem(PER_PAGE_KEY, String(perPage));
                  update({ per_page: perPage });
                }}
              />
            </>
          )}
        </div>
      </div>

      {openId && (
        <EntryModal
          id={openId}
          ids={modalIds}
          onClose={closeModal}
          onNavigate={setOpenId}
          onChanged={refresh}
        />
      )}

      {settingsOpen && <SettingsModal onClose={closeSettings} />}
    </div>
  );
};

export default FormEntries;
