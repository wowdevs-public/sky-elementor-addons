import { __ } from '@wordpress/i18n';

// Form Entries AJAX. Handlers live in Sky Addons Pro (includes/form-entries/class-ajax.php); same
// nonce and admin-ajax endpoint as the rest of the dashboard.
const config = () => window.SkyAddonsConfig || {};

const body = (action, fields = {}) => {
  const params = new URLSearchParams();
  params.append('action', `sky_addons_form_entries_${action}`);
  params.append('_wpnonce', config().nonce || '');

  Object.keys(fields).forEach((key) => {
    const value = fields[key];
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(`${key}[]`, String(item)));
    } else if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  });

  return params.toString();
};

const post = (action, fields) => fetch(config().ajax_url || window.ajaxurl, {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
  body: body(action, fields),
});

const request = async (action, fields = {}) => {
  let response;
  try {
    response = await post(action, fields);
  } catch (e) {
    throw new Error(__('Network error. Check your connection and try again.', 'sky-elementor-addons'));
  }

  let json = null;
  try {
    json = await response.json();
  } catch (e) {
    json = null;
  }

  if (!response.ok || !json?.success) {
    throw new Error(json?.data?.message || __('Something went wrong. Please try again.', 'sky-elementor-addons'));
  }

  return json.data;
};

export const listEntries = (filters) => request('list', filters);
export const getEntry = (id) => request('get', { id });
export const bulkEntries = (ids, op) => request('bulk', { ids, op });
export const emptyTrash = () => request('empty_trash');
export const resendEntries = (ids) => request('resend', { ids });
export const getSettings = () => request('settings_get');
export const saveSettings = (settings) => request('settings_save', {
  store_ip: settings.store_ip ? '1' : '0',
  retention_days: settings.retention_days,
});

// Streams the CSV through fetch so the nonce stays in the POST body (never in a URL), then saves
// it with a temporary object URL.
export const exportEntries = async (filters, ids = []) => {
  let response;
  try {
    response = await post('export', ids.length ? { ids } : filters);
  } catch (e) {
    throw new Error(__('Network error. Check your connection and try again.', 'sky-elementor-addons'));
  }

  const type = response.headers.get('Content-Type') || '';

  if (!response.ok || type.indexOf('text/csv') === -1) {
    let message = __('Export failed. Please try again.', 'sky-elementor-addons');
    try {
      const json = await response.json();
      message = json?.data?.message || message;
    } catch (e) { /* not JSON */ }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = match ? match[1] : 'form-entries.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
