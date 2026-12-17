import React from 'react';

import Icon from '../../components/includes/Icons';

const StatusCard = ({ icon, title, desc, children }) => (
  <div className="flex flex-col items-center py-12 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-100 dark:bg-purple-900/30">
      <Icon name={icon} className="h-6 w-6 text-purple-600 dark:text-purple-400" />
    </div>
    <p className="mb-1 text-base font-semibold text-gray-800 dark:text-gray-100">{title}</p>
    <p className="max-w-md text-sm text-gray-500 dark:text-gray-400">{desc}</p>
    {children}
  </div>
);

export default StatusCard;
