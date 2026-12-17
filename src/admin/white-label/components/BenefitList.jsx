import React from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

// Shown while White Label is off: what turning it on gives you.
const BenefitList = () => {
  const items = [
    { icon: 'tag', title: __('Your plugin title', 'sky-elementor-addons'), desc: __('In the admin menu, Plugins screen, dashboard and Elementor panel.', 'sky-elementor-addons') },
    { icon: 'wandMagicSparkles', title: __('Your menu icon and logo', 'sky-elementor-addons'), desc: __('Your own images instead of the Sky Addons logo.', 'sky-elementor-addons') },
    { icon: 'userShield', title: __('Access control', 'sky-elementor-addons'), desc: __('Lock or hide the License panel and the plugin from other administrators.', 'sky-elementor-addons') },
  ];

  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <li key={item.title} className="flex items-start gap-2.5 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/60">
            <Icon name={item.icon} className="mt-0.5 h-4 w-4 flex-shrink-0 text-purple-600 dark:text-purple-400" />
            <span>
              <span className="block text-sm font-medium text-gray-800 dark:text-gray-100">{item.title}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400">{item.desc}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
        {__('Turn on White Label with the switch above to set it up.', 'sky-elementor-addons')}
      </p>
    </div>
  );
};

export default BenefitList;
