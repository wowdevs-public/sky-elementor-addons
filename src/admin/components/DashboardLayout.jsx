import React, { Suspense, useEffect, useState } from "react";
import { __ } from "@wordpress/i18n";
import ErrorBoundary from "./includes/ErrorBoundary";
// The old vertical nav is preserved verbatim in includes/Sidebar.backup.jsx,
// with the full revert recipe in its header comment.
import TopNav from "./includes/TopNav";

// Props `isSidebarOpen` / `toggleSidebar` / `isLargeScreen` still arrive from the
// parent and are accepted but unused — kept so switching back to Sidebar needs no
// change upstream.
const DashboardLayout = ({
  data,
  activeTab,
  onTabClick,
  isSidebarOpen,
  toggleSidebar,
  isLargeScreen,
}) => {
  // Only tabs the user has actually opened get mounted. Without this every
  // lazy() chunk downloads on page load and every tab fires its own
  // admin-ajax request, even though only one tab is ever visible.
  // Visited tabs stay mounted so their state survives tab switching.
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([activeTab]));

  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  return (
    <div className="flex flex-col gap-0 my-4 lg:my-6">
      <TopNav data={data} activeTab={activeTab} onTabClick={onTabClick} />
      <div className="flex-1 w-full h-max text-gray-700 antialiased font-sans text-base font-light leading-relaxed py-0 rounded-lg overflow-hidden">
        {data
          .filter(({ value }) => visitedTabs.has(value))
          .map(({ value, desc }) => (
            <div
              key={value}
              className={`py-0 ${activeTab === value ? "block" : "hidden"}`}
            >
              <ErrorBoundary>
                <Suspense fallback={<div>{__('Loading...', 'sky-elementor-addons')}</div>}>
                  {desc}
                </Suspense>
              </ErrorBoundary>
            </div>
          ))}
      </div>
    </div>
  );
};

export default DashboardLayout;
