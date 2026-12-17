import React from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

// Image picker backed by the WordPress media library (enqueued on this page by PHP).
const MediaField = ({ label, hint, imageId, url, size = 'thumbnail', disabled = false, onChange }) => {
  const media = window.wp?.media;

  const open = () => {
    if (!media) return;

    const frame = media({
      title: label,
      button: { text: __('Use this image', 'sky-elementor-addons') },
      library: { type: 'image' },
      multiple: false,
    });

    frame.on('select', () => {
      const attachment = frame.state().get('selection').first()?.toJSON();
      if (!attachment?.id) return;
      const picked = attachment.sizes?.[size] || attachment.sizes?.medium || attachment.sizes?.full;
      onChange(attachment.id, picked?.url || attachment.url || '');
    });

    frame.open();
  };

  return (
    <div>
      <span className="block mb-2 text-sm font-medium text-gray-900 dark:text-white">{label}</span>
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-gray-300 bg-gray-50 dark:border-gray-600 dark:bg-gray-800">
          {url
            ? <img src={url} alt="" className="h-full w-full object-contain p-1" />
            : <Icon name="file" className="h-5 w-5 text-gray-400" />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={open}
            disabled={disabled || !media}
            className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {imageId ? __('Replace', 'sky-elementor-addons') : __('Choose image', 'sky-elementor-addons')}
          </button>
          {imageId ? (
            <button
              type="button"
              onClick={() => onChange(0, '')}
              disabled={disabled}
              className="px-2.5 py-1.5 text-xs font-medium text-red-600 rounded-md hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {__('Remove', 'sky-elementor-addons')}
            </button>
          ) : null}
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
      {!media && (
        <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
          {__('The media library is not available. Reload the page and try again.', 'sky-elementor-addons')}
        </p>
      )}
    </div>
  );
};

export default MediaField;
