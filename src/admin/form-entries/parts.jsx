import React from 'react';
import { __, sprintf } from '@wordpress/i18n';
import Swal from 'sweetalert2';

import Icon from '../components/includes/Icons';

// Complete class strings (Tailwind JIT scans source text, interpolated names ship no CSS).
export const BTN = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_PRIMARY = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-purple-600 border border-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_DANGER = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 dark:bg-gray-800 dark:text-red-400 dark:border-red-900 dark:hover:bg-red-900/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const INPUT = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-800 dark:border-gray-600 dark:text-white dark:placeholder-gray-400';

export const toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 2400,
  timerProgressBar: true,
});

export const toastError = (error) => Swal.fire({
  icon: 'error',
  title: __('Error', 'sky-elementor-addons'),
  text: error && error.message ? error.message : String(error),
});

export const confirmDanger = (title, text, confirmButtonText) => Swal.fire({
  title,
  text,
  icon: 'warning',
  showCancelButton: true,
  confirmButtonText,
  confirmButtonColor: '#dc2626',
  cancelButtonText: __('Cancel', 'sky-elementor-addons'),
}).then((result) => result.isConfirmed);

// ── Delivery chips ──────────────────────────────────────────────────────────
const CHIP = {
  green: 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  gray: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
};

export const mailInfo = (status) => ({
  sent: { tone: 'green', label: __('Email sent', 'sky-elementor-addons'), hint: __('The notification email was handed to your mail server.', 'sky-elementor-addons') },
  failed: { tone: 'red', label: __('Email failed', 'sky-elementor-addons'), hint: __('Your site could not send the email. Check your SMTP settings, then use Resend email.', 'sky-elementor-addons') },
  pending: { tone: 'amber', label: __('Email not confirmed', 'sky-elementor-addons'), hint: __('Sending started but never finished (the mail plugin may have crashed). Use Resend email to be sure.', 'sky-elementor-addons') },
  off: { tone: 'gray', label: __('Email off', 'sky-elementor-addons'), hint: __('This form only sends to a webhook.', 'sky-elementor-addons') },
}[status] || { tone: 'gray', label: status, hint: '' });

export const webhookInfo = (status) => ({
  sent: { tone: 'green', label: __('Webhook sent', 'sky-elementor-addons'), hint: __('The webhook endpoint accepted the submission.', 'sky-elementor-addons') },
  failed: { tone: 'red', label: __('Webhook failed', 'sky-elementor-addons'), hint: __('The endpoint was unreachable, refused the data or is misconfigured.', 'sky-elementor-addons') },
  pending: { tone: 'amber', label: __('Webhook not confirmed', 'sky-elementor-addons'), hint: __('Delivery started but never finished.', 'sky-elementor-addons') },
}[status] || null);

export const Chip = ({ info, icon }) => (
  <span
    title={info.hint}
    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full whitespace-nowrap ${CHIP[info.tone] || CHIP.gray}`}
  >
    {icon && <Icon name={icon} className="h-3 w-3" />}
    {info.label}
  </span>
);

export const DeliveryChips = ({ mail, webhook }) => {
  const hook = webhookInfo(webhook);
  return (
    <div className="flex flex-wrap gap-1">
      <Chip info={mailInfo(mail)} icon="envelope" />
      {hook && <Chip info={hook} icon="plug" />}
    </div>
  );
};

// ── Status tabs ─────────────────────────────────────────────────────────────
export const StatusTabs = ({ view, counts, onChange }) => {
  const tabs = [
    { key: 'all', label: __('All', 'sky-elementor-addons') },
    { key: 'unread', label: __('Unread', 'sky-elementor-addons') },
    { key: 'starred', label: __('Starred', 'sky-elementor-addons'), icon: 'star' },
    { key: 'trash', label: __('Trash', 'sky-elementor-addons'), icon: 'trash' },
  ];

  return (
    <div
      role="group"
      aria-label={__('Filter entries by status', 'sky-elementor-addons')}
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
            {tab.icon && <Icon name={tab.icon} className="h-3.5 w-3.5" />}
            {tab.label}
            <span
              className={`px-1.5 py-0.5 text-[10px] leading-none rounded-full ${active
                ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                : 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                }`}
            >
              {(counts && counts[tab.key]) || 0}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ── Pagination ──────────────────────────────────────────────────────────────
const PER_PAGE = [10, 20, 50, 100];

const PageButton = ({ label, icon, disabled, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className="w-8 h-8 flex items-center justify-center text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
  >
    <Icon name={icon} className="h-3.5 w-3.5" />
  </button>
);

export const Pagination = ({ page, pages, total, perPage, onPage, onPerPage }) => {
  const from = total ? (page - 1) * perPage + 1 : 0;
  const to = Math.min(total, page * perPage);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4 text-xs text-gray-500 dark:text-gray-400">
      <div className="flex items-center gap-3">
        <span>
          {sprintf(
            /* translators: 1: first row number, 2: last row number, 3: total entries */
            __('Showing %1$d–%2$d of %3$d', 'sky-elementor-addons'),
            from,
            to,
            total
          )}
        </span>
        <label className="flex items-center gap-1.5">
          <span>{__('Per page', 'sky-elementor-addons')}</span>
          <select
            value={perPage}
            onChange={(e) => onPerPage(parseInt(e.target.value, 10))}
            className="py-1 pl-2 pr-7 text-xs border border-gray-300 rounded-md bg-white dark:bg-gray-800 dark:border-gray-600 dark:text-gray-200"
          >
            {PER_PAGE.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <PageButton label={__('First page', 'sky-elementor-addons')} icon="chevronLeft" disabled={page <= 1} onClick={() => onPage(1)} />
        <PageButton label={__('Previous page', 'sky-elementor-addons')} icon="arrowLeft" disabled={page <= 1} onClick={() => onPage(page - 1)} />
        <span className="px-2 whitespace-nowrap">
          {sprintf(
            /* translators: 1: current page, 2: total pages */
            __('Page %1$d of %2$d', 'sky-elementor-addons'),
            page,
            pages
          )}
        </span>
        <PageButton label={__('Next page', 'sky-elementor-addons')} icon="arrowRight" disabled={page >= pages} onClick={() => onPage(page + 1)} />
        <PageButton label={__('Last page', 'sky-elementor-addons')} icon="chevronRight" disabled={page >= pages} onClick={() => onPage(pages)} />
      </div>
    </div>
  );
};
