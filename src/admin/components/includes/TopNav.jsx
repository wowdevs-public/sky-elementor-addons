import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { __ } from "@wordpress/i18n";

import Icon from "./Icons";

/**
 * Horizontal tab navigation — replaces the old left sidebar (Sidebar.backup.jsx).
 *
 * Why: class-menu.php:43-97 already registers all ten pages as WordPress submenu
 * items, so the sidebar rendered a second, identical navigation ~15px from the
 * first. WordPress owns vertical nav inside wp-admin; a plugin competing with it
 * always loses.
 *
 * Four things it does beyond being a row of buttons:
 *  - the active pill slides between tabs instead of cutting, so the eye tracks
 *    where it went
 *  - it sticks under the WP admin bar, because the widget list is ~103 cards and
 *    scrolling back up to switch section is the most common annoyance here
 *  - it scrolls rather than wraps; a wrapped bar costs three rows on a phone
 *    before any content appears
 *  - tabs flagged `more: true` sit in a "More" menu (12 tabs overflowed the row).
 *    The menu is rendered at nav level, not inside the rail: the rail scrolls
 *    horizontally, and an overflow box clips anything absolutely positioned in it.
 */

const Badge = ({ count }) => (count > 0 ? (
  <span className="min-w-[1.25rem] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-center text-white bg-red-500 rounded-full">
    {count > 99 ? "99+" : count}
  </span>
) : null);

const TAB_CLASS = "relative z-10 flex items-center gap-2 shrink-0 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-[#8441A4] transition-colors duration-200";

const TopNav = ({ data, activeTab, onTabClick }) => {
  const navRef = useRef(null);
  const railRef = useRef(null);
  const activeRef = useRef(null);
  const moreRef = useRef(null);
  const menuRef = useRef(null);

  const mainItems = data.filter((item) => !item.more);
  const moreItems = data.filter((item) => item.more);
  const activeMore = moreItems.find((item) => item.value === activeTab);
  const moreBadge = moreItems.reduce((sum, item) => sum + (item.badge > 0 ? item.badge : 0), 0);

  const [menu, setMenu] = useState({ open: false, right: 0 });

  // `ready` gates the transition: without it the pill animates in from x=0 on
  // first paint, which reads as a glitch rather than motion.
  const [pill, setPill] = useState({ left: 0, width: 0, ready: false });

  const measure = useCallback(() => {
    const el = activeRef.current;

    if (!el) {
      return;
    }

    setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
  }, []);

  // Layout effect, not effect — measuring after paint would show one frame with
  // the pill at its previous position.
  useLayoutEffect(() => {
    measure();
  }, [measure, activeTab, data]);

  useEffect(() => {
    const rail = railRef.current;

    if (!rail || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    // Fires on font load and dark-mode reflow too, not just window resize.
    const ro = new ResizeObserver(measure);
    ro.observe(rail);
    return () => ro.disconnect();
  }, [measure]);

  // Keep the current tab visible when the rail is scrolled — landing on a later
  // tab from a WP submenu link would otherwise show it off-screen.
  useEffect(() => {
    const rail = railRef.current;
    const el = activeRef.current;

    if (rail && el && rail.scrollWidth > rail.clientWidth) {
      el.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
  }, [activeTab]);

  const closeMenu = useCallback((focusButton = false) => {
    setMenu((prev) => (prev.open ? { ...prev, open: false } : prev));
    if (focusButton && moreRef.current) moreRef.current.focus();
  }, []);

  const toggleMenu = () => {
    const rail = railRef.current;
    const btn = moreRef.current;

    if (!rail || !btn) return;

    // Right-align the menu with the button, measured against the nav box.
    const right = Math.max(0, rail.clientWidth - (btn.offsetLeft - rail.scrollLeft + btn.offsetWidth));
    setMenu((prev) => ({ open: !prev.open, right }));
  };

  // Close on outside click, Escape, rail scroll and resize.
  useEffect(() => {
    if (!menu.open) return undefined;

    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) closeMenu();
    };
    const onKey = (e) => {
      if (e.key === "Escape") closeMenu(true);
    };
    const onMove = () => closeMenu();
    const rail = railRef.current;

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    if (rail) rail.addEventListener("scroll", onMove);

    // Focus the first item so the menu is usable from the keyboard.
    const first = menuRef.current && menuRef.current.querySelector("[role=menuitem]");
    if (first) first.focus();

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      if (rail) rail.removeEventListener("scroll", onMove);
    };
  }, [menu.open, closeMenu]);

  // Arrow keys move between menu items.
  const onMenuKey = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(menuRef.current.querySelectorAll("[role=menuitem]"));
    const index = items.indexOf(document.activeElement);
    const next = e.key === "ArrowDown" ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
    items[next].focus();
  };

  const pick = (value) => {
    closeMenu();
    onTabClick(value);
  };

  return (
    <nav
      ref={navRef}
      className="sticky top-0 md:top-8 z-30 bg-white dark:bg-gray-900 rounded-lg shadow-sm mb-4"
      aria-label="Sky Addons"
    >
      <div
        ref={railRef}
        className="relative flex items-center gap-1 overflow-x-auto p-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* Single moving pill rather than a background on each button. */}
        <span
          aria-hidden="true"
          className={`absolute top-2 bottom-2 rounded-lg bg-gradient-to-r from-indigo-800 to-purple-600 shadow-sm pointer-events-none ${pill.ready ? "transition-all duration-300 ease-out" : "opacity-0"}`}
          style={{ left: `${pill.left}px`, width: `${pill.width}px` }}
        />

        {mainItems.map(({ label, value, icon, badge }) => {
          const isActive = activeTab === value;

          return (
            <button
              key={value}
              ref={isActive ? activeRef : null}
              type="button"
              onClick={() => onTabClick(value)}
              aria-current={isActive ? "page" : undefined}
              title={label}
              className={`${TAB_CLASS} ${
                isActive
                  ? "text-white"
                  : "text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-white"
              }`}
            >
              <span className="grid place-items-center text-base leading-none">{icon}</span>
              {label}
              <Badge count={badge} />
            </button>
          );
        })}

        {moreItems.length > 0 && (
          <button
            ref={(el) => {
              moreRef.current = el;
              if (activeMore) activeRef.current = el;
            }}
            type="button"
            onClick={toggleMenu}
            aria-haspopup="menu"
            aria-expanded={menu.open}
            aria-current={activeMore ? "page" : undefined}
            className={`${TAB_CLASS} ${
              activeMore
                ? "text-white"
                : "text-gray-600 dark:text-gray-300 hover:text-[#8441A4] dark:hover:text-white"
            }`}
          >
            {activeMore ? (
              <>
                <span className="grid place-items-center text-base leading-none">{activeMore.icon}</span>
                {activeMore.label}
              </>
            ) : (
              __("More", "sky-elementor-addons")
            )}
            <Badge count={moreBadge} />
            <Icon name="chevronDown" className={`h-3.5 w-3.5 transition-transform ${menu.open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>

      {menu.open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={__("More", "sky-elementor-addons")}
          onKeyDown={onMenuKey}
          className="absolute top-full mt-1 z-40 min-w-[13rem] p-1.5 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-lg shadow-lg"
          style={{ right: `${menu.right}px` }}
        >
          {moreItems.map(({ label, value, icon, badge }) => {
            const isActive = activeTab === value;

            return (
              <button
                key={value}
                type="button"
                role="menuitem"
                onClick={() => pick(value)}
                aria-current={isActive ? "page" : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium text-left outline-none focus-visible:ring-2 focus-visible:ring-[#8441A4] transition-colors ${
                  isActive
                    ? "bg-purple-50 text-[#8441A4] dark:bg-purple-900/30 dark:text-white"
                    : "text-gray-600 hover:bg-gray-50 hover:text-[#8441A4] dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
                }`}
              >
                <span className="grid place-items-center text-base leading-none">{icon}</span>
                <span className="flex-1">{label}</span>
                <Badge count={badge} />
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
};

export default TopNav;
