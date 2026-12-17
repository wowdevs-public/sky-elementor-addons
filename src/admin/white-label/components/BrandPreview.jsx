import React from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

// A sketch of the four places the title, icon and logo appear. Updates as you type.
const BrandPreview = ({ title, iconUrl, logoUrl }) => {
  const assets = window.SkyAddonsConfig?.assets_url || '';
  const defaultIcon = assets ? `${assets}images/icon-mono.svg` : '';
  const defaultLogo = assets ? `${assets}images/logo-animated.svg` : '';
  const icon = iconUrl || defaultIcon;
  const logo = logoUrl || defaultLogo;

  const Label = ({ children }) => (
    <p className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">{children}</p>
  );

  return (
    <div className="xl:sticky xl:top-10 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <h5 className="mb-4 text-sm font-bold uppercase tracking-wide text-gray-400 dark:text-gray-500">
        {__('Preview', 'sky-elementor-addons')}
      </h5>

      <Label>{__('Admin menu', 'sky-elementor-addons')}</Label>
      <div className="mb-5 flex items-center gap-2.5 rounded-md bg-[#2271b1] px-3 py-2.5 text-sm text-white">
        {icon ? <img src={icon} alt="" className="h-5 w-5 flex-shrink-0 object-contain" /> : null}
        <span className="truncate">{title}</span>
      </div>

      <Label>{__('Plugins screen', 'sky-elementor-addons')}</Label>
      <div className="mb-5 rounded-md border border-gray-200 bg-white px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800">
        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{title}</span>
        <span className="mt-1 block text-[11px] text-[#2271b1] dark:text-sky-400">
          {__('Settings', 'sky-elementor-addons')} | {__('Deactivate', 'sky-elementor-addons')}
        </span>
      </div>

      <Label>{__('Elementor widget panel', 'sky-elementor-addons')}</Label>
      <div className="mb-5 flex items-center justify-between gap-2 rounded-md bg-[#26292c] px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-gray-200">
        <span className="truncate">{title}</span>
        <Icon name="chevronDown" className="h-3 w-3 flex-shrink-0 text-gray-400" />
      </div>

      <Label>{__('Dashboard header', 'sky-elementor-addons')}</Label>
      <div className="flex items-center gap-2.5 rounded-md border border-gray-200 bg-white px-3 py-2.5 dark:border-gray-700 dark:bg-gray-800">
        {logo ? <img src={logo} alt="" className="h-8 w-8 flex-shrink-0 rounded object-contain" /> : null}
        <span className="truncate text-sm font-bold text-gray-900 dark:text-white">{title}</span>
      </div>
    </div>
  );
};

export default BrandPreview;
