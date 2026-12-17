import { __ } from '@wordpress/i18n';

// White Label AJAX. Same nonce and admin-ajax endpoint as the rest of the dashboard.
const request = async (action, fields = {}) => {
  const config = window.SkyAddonsConfig || {};
  const body = new URLSearchParams({ action, _wpnonce: config.nonce || '', ...fields });

  const response = await fetch(config.ajax_url || window.ajaxurl, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: body.toString(),
  });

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

export const getWhiteLabel = () => request('sky_addons_white_label_get');

export const saveWhiteLabel = (settings) => request('sky_addons_white_label_save', {
  'settings[enabled]': settings.enabled ? '1' : '0',
  'settings[title]': settings.title || '',
  'settings[menu_icon_id]': String(settings.menu_icon_id || 0),
  'settings[logo_id]': String(settings.logo_id || 0),
  'settings[license_panel]': settings.license_panel || 'show',
  'settings[hide_for_owner]': settings.hide_for_owner ? '1' : '0',
  'settings[hide_plugin]': settings.hide_plugin ? '1' : '0',
});

export const resetWhiteLabel = () => request('sky_addons_white_label_reset');
