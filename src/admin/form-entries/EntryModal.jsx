import React, { useEffect, useRef, useState, useCallback } from 'react';
import { __, sprintf } from '@wordpress/i18n';

import Icon from '../components/includes/Icons';
import copyText from '../components/includes/copyText';
import { getEntry, bulkEntries, resendEntries } from './api';
import { BTN, BTN_DANGER, Chip, mailInfo, webhookInfo, toast, toastError, confirmDanger } from './parts';

// Only http(s) links are rendered as links; anything else stays plain text.
const safeUrl = (url) => (/^https?:\/\//i.test(url || '') ? url : '');

const MetaRow = ({ icon, label, children }) => (
  <div className="flex items-start gap-2.5 py-2">
    <Icon name={icon} className="h-3.5 w-3.5 mt-0.5 text-gray-400 flex-shrink-0" />
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-gray-400 m-0">{label}</p>
      <div className="text-xs text-gray-700 dark:text-gray-200 break-words">{children}</div>
    </div>
  </div>
);

const EntryModal = ({ id, ids, onClose, onNavigate, onChanged }) => {
  const [entry, setEntry] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const dialogRef = useRef(null);
  const request = useRef(0);

  const load = useCallback(() => {
    const seq = ++request.current;
    setError('');
    setEntry(null);
    getEntry(id)
      .then((data) => {
        if (seq !== request.current) return;
        setEntry(data);
        onChanged({ quiet: true });
      })
      .catch((e) => { if (seq === request.current) setError(e.message); });
  }, [id, onChanged]);

  useEffect(() => { load(); }, [load]);

  const index = ids.indexOf(id);
  const prevId = index > 0 ? ids[index - 1] : null;
  const nextId = index > -1 && index < ids.length - 1 ? ids[index + 1] : null;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft' && prevId) onNavigate(prevId);
      if (e.key === 'ArrowRight' && nextId) onNavigate(nextId);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, onNavigate, prevId, nextId]);

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.focus();
  }, []);

  const run = async (key, fn, done) => {
    setBusy(key);
    try {
      await fn();
      if (done) done();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy('');
    }
  };

  const setStatus = (op, patch, message) => run(op, async () => {
    await bulkEntries([id], op);
    setEntry((prev) => ({ ...prev, ...patch }));
    onChanged();
    if (message) toast.fire({ icon: 'success', title: message });
  });

  const handleTrash = () => run('trash', async () => {
    await bulkEntries([id], 'trash');
    onChanged();
    toast.fire({ icon: 'success', title: __('Moved to Trash', 'sky-elementor-addons') });
    onClose();
  });

  const handleDelete = async () => {
    const ok = await confirmDanger(
      __('Delete this entry permanently?', 'sky-elementor-addons'),
      __('This cannot be undone.', 'sky-elementor-addons'),
      __('Delete permanently', 'sky-elementor-addons')
    );
    if (!ok) return;
    run('delete', async () => {
      await bulkEntries([id], 'delete');
      onChanged();
      toast.fire({ icon: 'success', title: __('Entry deleted', 'sky-elementor-addons') });
      onClose();
    });
  };

  const handleResend = () => run('resend', async () => {
    const result = await resendEntries([id]);
    setEntry((prev) => ({ ...prev, mail_status: result.sent ? 'sent' : 'failed' }));
    onChanged();
    if (result.sent) {
      toast.fire({ icon: 'success', title: __('Email sent', 'sky-elementor-addons') });
    } else {
      toastError(new Error(__('The email could not be sent. Check your SMTP settings.', 'sky-elementor-addons')));
    }
  });

  const copy = async (text) => {
    const ok = await copyText(text);
    toast.fire({ icon: ok ? 'success' : 'error', title: ok ? __('Copied', 'sky-elementor-addons') : __('Could not copy', 'sky-elementor-addons') });
  };

  const inTrash = entry && entry.status === 'trash';
  const hook = entry ? webhookInfo(entry.webhook_status) : null;
  const pageUrl = entry ? safeUrl(entry.page_url) : '';
  const editUrl = entry ? safeUrl(entry.edit_url) : '';
  const userUrl = entry && entry.user ? safeUrl(entry.user.url) : '';

  return (
    <div className="fixed inset-0 z-[100000] flex items-start justify-center p-4 sm:p-8 overflow-y-auto bg-gray-900/60" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={__('Form entry', 'sky-elementor-addons')}
        className="relative w-full max-w-4xl bg-white dark:bg-gray-900 rounded-xl shadow-2xl outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <div className="min-w-0">
            <h2 className="m-0 text-base font-semibold text-gray-900 dark:text-white truncate">
              {entry ? entry.form_name : __('Loading…', 'sky-elementor-addons')}
            </h2>
            {entry && (
              <p className="m-0 mt-0.5 text-xs text-gray-500 dark:text-gray-400" title={entry.created_at}>
                {sprintf(
                  /* translators: 1: entry number, 2: date */
                  __('Entry #%1$d · %2$s', 'sky-elementor-addons'),
                  entry.id,
                  entry.created_local
                )}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" className={BTN} disabled={!prevId} onClick={() => onNavigate(prevId)} aria-label={__('Previous entry', 'sky-elementor-addons')} title={__('Previous entry', 'sky-elementor-addons')}>
              <Icon name="chevronLeft" className="h-3.5 w-3.5" />
            </button>
            <button type="button" className={BTN} disabled={!nextId} onClick={() => onNavigate(nextId)} aria-label={__('Next entry', 'sky-elementor-addons')} title={__('Next entry', 'sky-elementor-addons')}>
              <Icon name="chevronRight" className="h-3.5 w-3.5" />
            </button>
            <button type="button" className={BTN} onClick={onClose} aria-label={__('Close', 'sky-elementor-addons')} title={__('Close', 'sky-elementor-addons')}>
              <Icon name="xmark" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="p-8 text-center">
            <Icon name="triangleExclamation" className="h-6 w-6 text-red-500 mb-2" />
            <p className="text-sm text-gray-700 dark:text-gray-200 mb-4">{error}</p>
            <button type="button" className={BTN} onClick={load}>
              <Icon name="arrowsRotate" className="h-3.5 w-3.5" />
              {__('Try again', 'sky-elementor-addons')}
            </button>
          </div>
        )}

        {!error && !entry && (
          <div className="flex justify-center items-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500" />
          </div>
        )}

        {entry && (
          <>
            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2 px-5 py-3 bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-100 dark:border-gray-800">
              {!inTrash && (
                <>
                  <button
                    type="button"
                    className={BTN}
                    disabled={!!busy}
                    onClick={() => setStatus(entry.starred ? 'unstar' : 'star', { starred: !entry.starred })}
                  >
                    <Icon name="star" className={`h-3.5 w-3.5 ${entry.starred ? 'fill-current text-amber-400' : ''}`} />
                    {entry.starred ? __('Unstar', 'sky-elementor-addons') : __('Star', 'sky-elementor-addons')}
                  </button>
                  <button
                    type="button"
                    className={BTN}
                    disabled={!!busy}
                    onClick={() => setStatus('unread', { status: 'unread' }, __('Marked as unread', 'sky-elementor-addons'))}
                  >
                    <Icon name="eyeSlash" className="h-3.5 w-3.5" />
                    {__('Mark unread', 'sky-elementor-addons')}
                  </button>
                  <button type="button" className={BTN} disabled={!!busy} onClick={handleResend}>
                    <Icon name={busy === 'resend' ? 'spinner' : 'send'} spin={busy === 'resend'} className="h-3.5 w-3.5" />
                    {__('Resend email', 'sky-elementor-addons')}
                  </button>
                  <button type="button" className={`${BTN_DANGER} sm:ml-auto`} disabled={!!busy} onClick={handleTrash}>
                    <Icon name="trash" className="h-3.5 w-3.5" />
                    {__('Move to Trash', 'sky-elementor-addons')}
                  </button>
                </>
              )}
              {inTrash && (
                <>
                  <button
                    type="button"
                    className={BTN}
                    disabled={!!busy}
                    onClick={() => setStatus('restore', { status: 'read' }, __('Entry restored', 'sky-elementor-addons'))}
                  >
                    <Icon name="undo" className="h-3.5 w-3.5" />
                    {__('Restore', 'sky-elementor-addons')}
                  </button>
                  <button type="button" className={`${BTN_DANGER} sm:ml-auto`} disabled={!!busy} onClick={handleDelete}>
                    <Icon name="trash" className="h-3.5 w-3.5" />
                    {__('Delete permanently', 'sky-elementor-addons')}
                  </button>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3">
              {/* Fields */}
              <div className="lg:col-span-2 p-5 lg:border-r border-gray-100 dark:border-gray-800">
                {entry.fields.length === 0 && (
                  <p className="text-sm text-gray-500">{__('This entry has no fields.', 'sky-elementor-addons')}</p>
                )}
                <dl className="m-0 divide-y divide-gray-100 dark:divide-gray-800">
                  {entry.fields.map((field, i) => (
                    <div key={`${field.name}-${i}`} className="group py-3 first:pt-0">
                      <dt className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                        <span>{field.label || field.name}</span>
                        {field.value !== '' && (
                          <button
                            type="button"
                            onClick={() => copy(field.value)}
                            className="opacity-60 group-hover:opacity-100 focus:opacity-100 text-gray-400 hover:text-purple-600 transition-opacity"
                            aria-label={sprintf(
                              /* translators: %s: field label */
                              __('Copy %s', 'sky-elementor-addons'),
                              field.label || field.name
                            )}
                            title={__('Copy', 'sky-elementor-addons')}
                          >
                            <Icon name="copy" className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </dt>
                      <dd className="m-0 mt-1 text-sm text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words">
                        {field.value !== '' ? field.value : <span className="text-gray-400 italic">{__('(empty)', 'sky-elementor-addons')}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Meta */}
              <div className="p-5 divide-y divide-gray-100 dark:divide-gray-800">
                <MetaRow icon="envelope" label={__('Delivery', 'sky-elementor-addons')}>
                  <div className="flex flex-col gap-1.5 mt-1">
                    <div>
                      <Chip info={mailInfo(entry.mail_status)} icon="envelope" />
                      <p className="m-0 mt-1 text-[11px] text-gray-500 dark:text-gray-400">{mailInfo(entry.mail_status).hint}</p>
                    </div>
                    {hook && (
                      <div>
                        <Chip info={hook} icon="plug" />
                        <p className="m-0 mt-1 text-[11px] text-gray-500 dark:text-gray-400">{hook.hint}</p>
                      </div>
                    )}
                  </div>
                </MetaRow>

                <MetaRow icon="fileLines" label={__('Page', 'sky-elementor-addons')}>
                  {pageUrl ? (
                    <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="text-purple-600 hover:underline break-all">
                      {entry.page_title || pageUrl}
                    </a>
                  ) : (entry.page_title || '—')}
                  {editUrl && (
                    <div className="mt-1">
                      <a href={editUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-gray-500 hover:text-purple-600">
                        <Icon name="pencil" className="h-3 w-3" />
                        {__('Edit form in Elementor', 'sky-elementor-addons')}
                      </a>
                    </div>
                  )}
                </MetaRow>

                <MetaRow icon="user" label={__('Submitted by', 'sky-elementor-addons')}>
                  {entry.user ? (
                    userUrl ? <a href={userUrl} target="_blank" rel="noopener noreferrer" className="text-purple-600 hover:underline">{entry.user.name}</a> : entry.user.name
                  ) : __('Guest', 'sky-elementor-addons')}
                </MetaRow>

                <MetaRow icon="clock" label={__('Submitted', 'sky-elementor-addons')}>
                  <span title={entry.created_at}>{entry.created_local}</span>
                </MetaRow>

                {entry.ip && (
                  <MetaRow icon="locationDot" label={__('IP address', 'sky-elementor-addons')}>{entry.ip}</MetaRow>
                )}
                {entry.user_agent && (
                  <MetaRow icon="monitor" label={__('Browser', 'sky-elementor-addons')}>{entry.user_agent}</MetaRow>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default EntryModal;
