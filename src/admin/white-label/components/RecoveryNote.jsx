import React, { useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

// Collapsible recovery steps. Opens by itself once something is being hidden.
const RecoveryNote = ({ code, open = false }) => {
  const [isOpen, setIsOpen] = useState(open);

  useEffect(() => {
    if (open) setIsOpen(true);
  }, [open]);

  return (
    <details
      open={isOpen}
      onToggle={(e) => setIsOpen(e.currentTarget.open)}
      className="group rounded-xl border border-gray-200 dark:border-gray-700 p-4"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200 [&::-webkit-details-marker]:hidden">
        <Icon name="lifeRing" className="h-4 w-4 flex-shrink-0 text-gray-400" />
        {__('Locked out? How to get back in', 'sky-elementor-addons')}
        <Icon name="chevronDown" className="ml-auto h-3.5 w-3.5 flex-shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>

      <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
        <li>
          {__('Add this line to wp-config.php, above "That\'s all, stop editing!":', 'sky-elementor-addons')}
          <code className="mt-1.5 block overflow-x-auto whitespace-nowrap rounded border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-[11px] text-gray-800 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200">
            {code}
          </code>
        </li>
        <li>{__('Reload this page. White Label is switched off and these settings are open to every administrator.', 'sky-elementor-addons')}</li>
        <li>{__('Change what you need and save, then remove the line to turn White Label back on.', 'sky-elementor-addons')}</li>
      </ol>
    </details>
  );
};

export default RecoveryNote;
