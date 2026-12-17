import React from 'react';
import { __ } from '@wordpress/i18n';

import Icon from '../../components/includes/Icons';

const Spinner = () => <Icon name="spinner" spin className="h-3.5 w-3.5" />;

// Footer of the White Label card only — every label names White Label, so it can't be
// mistaken for a License-tab or page-wide action.
const ActionFooter = ({ dirty, saving, turningOff, canReset, onReset, onSave }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-gray-200 bg-gray-50 px-6 py-4 dark:border-gray-700 dark:bg-gray-800/40">
    <div>
      {canReset && (
        <button
          type="button"
          onClick={onReset}
          disabled={!!saving}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-900/30"
        >
          {saving === 'reset' ? <Spinner /> : <Icon name="undo" className="h-3.5 w-3.5" />}
          {__('Reset White Label', 'sky-elementor-addons')}
        </button>
      )}
    </div>

    <div className="flex flex-wrap items-center gap-3">
      <span className={`text-xs ${dirty ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400'}`}>
        {dirty ? __('Unsaved White Label changes', 'sky-elementor-addons') : __('White Label settings saved', 'sky-elementor-addons')}
      </span>
      <button
        type="button"
        onClick={onSave}
        disabled={!!saving || !dirty}
        className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700 focus:outline-none focus:ring-4 focus:ring-purple-200 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:ring-purple-800"
      >
        {saving === 'save' && <Spinner />}
        {turningOff ? __('Save and turn off White Label', 'sky-elementor-addons') : __('Save White Label', 'sky-elementor-addons')}
      </button>
    </div>
  </div>
);

export default ActionFooter;
