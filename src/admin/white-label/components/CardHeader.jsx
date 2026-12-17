import React from 'react';
import { __ } from '@wordpress/i18n';
import Switch from 'react-switch';

import Icon from '../../components/includes/Icons';
import { SWITCH_ON_COLOR, SWITCH_ON_HANDLE_COLOR } from '../../components/includes/theme';

// Card header: what White Label is, its saved status, and the master switch.
const CardHeader = ({ status, enabled, disabled = false, onToggle }) => (
  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 px-6 py-5 dark:border-gray-700">
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-gray-800">
        <Icon name="tag" className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{__('White Label', 'sky-elementor-addons')}</h3>
          {status && (
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status === 'active'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
              : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
              }`}
            >
              {status === 'active' ? __('Active', 'sky-elementor-addons') : __('Off', 'sky-elementor-addons')}
            </span>
          )}
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            {__('Agency', 'sky-elementor-addons')}
          </span>
        </div>
        <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
          {__('Included with your Agency license. Rebrand the WordPress admin for your clients and decide what other administrators can see.', 'sky-elementor-addons')}
        </p>
      </div>
    </div>

    <label className="flex flex-shrink-0 cursor-pointer items-center gap-3">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
        {enabled ? __('Enabled', 'sky-elementor-addons') : __('Disabled', 'sky-elementor-addons')}
      </span>
      <Switch
        checked={enabled}
        disabled={disabled}
        onChange={onToggle}
        onColor={SWITCH_ON_COLOR}
        onHandleColor={SWITCH_ON_HANDLE_COLOR}
        handleDiameter={18}
        uncheckedIcon={false}
        checkedIcon={false}
        boxShadow="0px 1px 4px rgba(0,0,0,0.4)"
        height={12}
        width={32}
        aria-label={__('Enable White Label', 'sky-elementor-addons')}
      />
    </label>
  </div>
);

export default CardHeader;
