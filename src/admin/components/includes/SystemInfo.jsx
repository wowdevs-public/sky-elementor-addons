import React, { useState } from 'react';
import { __, sprintf } from "@wordpress/i18n";
import Icon from "./Icons";
import copyText from "./copyText";

const STATUS_STYLES = {
    ok: { icon: "circleCheck", color: 'text-emerald-500', dot: 'bg-emerald-500' },
    warn: { icon: "triangleExclamation", color: 'text-amber-500', dot: 'bg-amber-500' },
    off: { icon: "minus", color: 'text-gray-400', dot: 'bg-gray-300 dark:bg-gray-600' },
};

/**
 * Server environment table, fed by SkyAddonsConfig.system_info (localised in
 * class-core.php). Lives on the dashboard home tab because it answers
 * "is my site set up correctly?", and copies as plain text for support tickets.
 */
const SystemInfo = ({ defaultOpen = false }) => {
    const info = window.SkyAddonsConfig?.system_info;
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const [copied, setCopied] = useState(false);

    if (!Array.isArray(info) || info.length === 0) return null;

    const warnCount = info.filter((row) => row.status === 'warn').length;

    const copyReport = () => {
        const lines = info.map((row) => {
            const value = row.type === 'bool'
                ? (row.value ? __('Yes', 'sky-elementor-addons') : __('No', 'sky-elementor-addons'))
                : row.value;
            return `${row.label}: ${value}`;
        });

        const config = window.SkyAddonsConfig || {};
        lines.unshift(`Sky Addons: ${config.version || ''}${config.pro_version ? ` (Pro ${config.pro_version})` : ''}`);

        copyText(lines.join('\n')).then((ok) => {
            if (!ok) return;

            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <div className="rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4">
                <span className="flex-shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-sm">
                    <Icon name="server" className="h-4 w-4" />
                </span>
                <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                        {__('System Info', 'sky-elementor-addons')}
                    </h2>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                        {warnCount > 0
                            /* translators: %d: number of environment checks that need attention. */
                            ? sprintf(__('%d item needs attention — copy this when contacting support.', 'sky-elementor-addons'), warnCount)
                            : __('Your server environment — copy this when contacting support.', 'sky-elementor-addons')}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={copyReport}
                    className="flex-shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    title={__('Copy system info', 'sky-elementor-addons')}
                >
                    <Icon name={copied ? "check" : "copy"} className={`h-3 w-3 ${copied ? 'text-emerald-500' : ''}`} />
                    {copied ? __('Copied', 'sky-elementor-addons') : __('Copy', 'sky-elementor-addons')}
                </button>
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    className="flex-shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? __('Hide system info', 'sky-elementor-addons') : __('Show system info', 'sky-elementor-addons')}
                >
                    <Icon name="chevronDown" className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
            </div>

            {isOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-gray-100 dark:bg-gray-700/60 border-t border-gray-100 dark:border-gray-700">
                    {info.map((row, i) => {
                        const style = STATUS_STYLES[row.status] || STATUS_STYLES.off;
                        const isBool = row.type === 'bool';
                        return (
                            <div
                                key={i}
                                className="flex items-center justify-between gap-3 px-5 py-3 bg-white dark:bg-gray-900"
                            >
                                <span className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                                    <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                                    {row.label}
                                </span>
                                <span className={`flex items-center gap-1.5 text-xs font-semibold ${isBool ? style.color : 'text-gray-800 dark:text-gray-100'}`}>
                                    {isBool ? (
                                        <Icon
                                            name={row.value ? "circleCheck" : "circleXmark"}
                                            className={`h-3.5 w-3.5 ${row.value ? 'text-emerald-500' : 'text-red-500'}`}
                                        />
                                    ) : (
                                        row.value
                                    )}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default SystemInfo;
