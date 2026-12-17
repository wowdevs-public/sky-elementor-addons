/**
 * BACKUP — the original left vertical navigation.
 *
 * Not imported anywhere. Webpack is entry-based, so an unreferenced file is never
 * bundled; this costs nothing at runtime. Naming follows the existing convention
 * (see src/less/widgets/audio-player.backup.less).
 *
 * Replaced 2026-07-27 by includes/TopNav.jsx. Reason: class-menu.php:43-97 already
 * registers all ten pages as WordPress submenu items, so this rendered a second,
 * identical navigation ~15px from the first.
 *
 * ── To revert to the sidebar ────────────────────────────────────────────────
 * 1. Rename this file back to `Sidebar.jsx`.
 * 2. In components/DashboardLayout.jsx:
 *      - import Sidebar from "./includes/Sidebar";   (instead of TopNav)
 *      - wrapper class: "flex flex-col xl:flex-row gap-4 my-4 lg:my-6"
 *      - render <Sidebar data={data} activeTab={activeTab} onTabClick={onTabClick}
 *          isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar}
 *          isLargeScreen={isLargeScreen} />  in place of <TopNav … />
 *      - restore the SmallScreenToggle button (see git history of that file) and
 *        its `"bars"` import, rendered when `!isLargeScreen`.
 * 3. `npm run wpbuild`
 *
 * Dashboard.jsx still owns `isSidebarOpen` / `toggleSidebar` / `isLargeScreen` and
 * still passes them down, so nothing upstream needs changing either way.
 *
 * If reverting, also decide the duplication: either keep this AND call
 * remove_submenu_page() for the nine duplicate WP entries in class-menu.php, or
 * accept two identical navigations. Shipping both was the original problem.
 */

import React from "react";
import Sticky from "react-sticky-el";
import { __ } from "@wordpress/i18n";
import Icon from "./Icons";

const SidebarHeader = ({ isSidebarOpen, isLargeScreen, toggleSidebar }) => (
  <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/20 dark:border-gray-800">
    {isSidebarOpen && (
      <h3 className="text-lg font-bold text-white uppercase">
        {SkyAddonsConfig.plugin_name}
      </h3>
    )}
    {isLargeScreen && (
      <button
        onClick={toggleSidebar}
        className="p-2 rounded-lg hover:bg-purple-700 dark:hover:bg-gray-800 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-50 ml-auto leading-none"
        aria-label={isSidebarOpen ? __('Hide Menu', 'sky-elementor-addons') : __('Show Menu', 'sky-elementor-addons')}
        title={isSidebarOpen ? __('Hide Menu', 'sky-elementor-addons') : __('Show Menu', 'sky-elementor-addons')}
      >
        <Icon
          name={isSidebarOpen ? "chevronLeft" : "chevronRight"}
          className="h-5 w-5"
        />
      </button>
    )}
  </div>
);

const Sidebar = ({
  data,
  activeTab,
  onTabClick,
  isSidebarOpen,
  toggleSidebar,
  isLargeScreen,
}) => {
  const renderTabs = () => {
    return data.map(({ label, value, icon }) => (
      <button
        key={value}
        onClick={() => onTabClick(value)}
        className={`flex py-1.5 mb-1 items-center w-full leading-tight transition-all rounded-lg outline-none text-start justify-start font-sans text-base font-normal select-none cursor-pointer ${activeTab === value
            ? "tab-active text-gray-900 bg-white dark:bg-gray-800 dark:text-white"
            : "hover:bg-purple-700 text-white"
          }`}
      >
        <div className="flex gap-3 items-center w-full px-2 py-3 leading-tight transition-all rounded-lg outline-none text-start">
          <div className="grid place-items-center">{icon}</div>
          {isSidebarOpen && label}
        </div>
      </button>
    ));
  };

  const sidebarContent = (
    <div className="bg-gradient-to-r from-indigo-800 to-purple-600 dark:from-gray-900 dark:to-gray-900 p-4 shadow-xl rounded-lg">
      <SidebarHeader
        isSidebarOpen={isSidebarOpen}
        isLargeScreen={isLargeScreen}
        toggleSidebar={toggleSidebar}
      />
      {renderTabs()}
    </div>
  );

  return (
    <div
      className={`transition-all duration-300 ease-in-out ${!isLargeScreen && !isSidebarOpen
          ? "hidden"
          : isLargeScreen
            ? isSidebarOpen
              ? "min-w-56"
              : "w-[70px]"
            : "min-w-56"
        }`}
    >
      <Sticky>{sidebarContent}</Sticky>
    </div>
  );
};

export default Sidebar;
