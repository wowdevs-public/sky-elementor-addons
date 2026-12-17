import React from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

const LicensePanelField = ({ value, hideForOwner = false, recoveryCode = '', disabled = false, onChange, onHideForOwnerChange }) => {
  const options = [
    {
      value: 'show',
      icon: 'eye',
      title: __('Show', 'sky-elementor-addons'),
      desc: __('Every administrator can view and manage the license.', 'sky-elementor-addons'),
    },
    {
      value: 'lock',
      icon: 'lock',
      title: __('Lock', 'sky-elementor-addons'),
      desc: __('Others see the license status only: no full key, no activate or deactivate.', 'sky-elementor-addons'),
    },
    {
      value: 'hide',
      icon: 'eyeSlash',
      title: __('Hide', 'sky-elementor-addons'),
      desc: __('The License panel is removed for everyone except you.', 'sky-elementor-addons'),
    },
  ];

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <h6 className="text-base font-semibold text-gray-800 dark:text-gray-100">{__('License panel', 'sky-elementor-addons')}</h6>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
        {__('Choose what other administrators see. You keep full access unless you also tick "Hide from me too".', 'sky-elementor-addons')}
      </p>

      <div role="radiogroup" aria-label={__('License panel', 'sky-elementor-addons')} className="mt-4 grid gap-3 sm:grid-cols-3">
        {options.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={`text-left rounded-xl border p-4 transition-colors disabled:cursor-not-allowed ${active
                ? 'border-purple-500 bg-purple-50 dark:border-purple-400 dark:bg-purple-900/20'
                : 'border-gray-200 hover:border-purple-300 dark:border-gray-700 dark:hover:border-purple-600'
                }`}
            >
              <span className={`flex items-center gap-2 text-sm font-semibold ${active ? 'text-purple-700 dark:text-purple-300' : 'text-gray-800 dark:text-gray-100'}`}>
                <Icon name={option.icon} className="h-4 w-4" />
                {option.title}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{option.desc}</span>
            </button>
          );
        })}
      </div>

      {value === 'hide' && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-900/20">
          <input
            type="checkbox"
            checked={!!hideForOwner}
            disabled={disabled}
            onChange={(e) => onHideForOwnerChange && onHideForOwnerChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 text-purple-600 focus:ring-purple-500 disabled:cursor-not-allowed"
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-amber-900 dark:text-amber-200">
              {__('Hide from me too', 'sky-elementor-addons')}
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              {__('Also removes the License panel and these White Label settings for you. The only way back is adding this line to wp-config.php:', 'sky-elementor-addons')}
            </span>
            <code className="mt-2 block overflow-x-auto whitespace-nowrap rounded border border-amber-200 bg-white px-3 py-2 font-mono text-[11px] text-gray-800 dark:border-amber-900 dark:bg-gray-900 dark:text-gray-200">
              {recoveryCode}
            </code>
          </span>
        </label>
      )}
    </div>
  );
};

export default LicensePanelField;
