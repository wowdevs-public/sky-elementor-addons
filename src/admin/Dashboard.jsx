import React, { useState, useEffect, useMemo, lazy } from "react";
import { __ } from "@wordpress/i18n";

import Nav from "./components/includes/Nav";
import Footer from "./components/includes/Footer";
import DashboardLayout from "./components/DashboardLayout";

const Welcome = lazy(() => import("./components/Welcome"));
const Widgets = lazy(() => import("./components/Widgets"));
const Extensions = lazy(() => import("./components/Extensions"));
const ThirdParty = lazy(() => import("./components/ThirdParty"));
const API = lazy(() => import("./components/Api"));
const License = lazy(() => import("./components/License"));
const GetPro = lazy(() => import("./components/includes/GetPro"));
const FAQs = lazy(() => import("./components/FAQs"));
// const Reviews = lazy(() => import("./components/Reviews"));
const ThemeBuilder = lazy(() => import("./components/ThemeBuilder"));
const CustomScripts = lazy(() => import("./components/CustomScripts"));
const StarterSites = lazy(() => import("./components/StarterSites"));
const Advanced = lazy(() => import("./components/Advanced"));
const FormEntries = lazy(() => import("./components/FormEntries"));

import Icon from "./components/includes/Icons";

const LARGE_SCREEN_QUERY = "(min-width: 1280px)";

const Dashboard = () => {
  const config = window.SkyAddonsConfig || {};
  const pluginNameWithoutSpace = (config.plugin_name || 'SkyAddons').replace(/\s+/g, '');

  // White Label (Pro includes/white-label/hooks/class-dashboard.php) can hide the License tab for
  // other administrators. Older Core/Pro combinations send nothing, so every tab stays.
  const hideLicenseTab = (config.white_label || {}).license_panel === 'hide';

  // Form Entries: Sky Addons Pro adds `form_entries` to the config (data and PHP live in Pro).
  // Older Pro or no Pro sends nothing, so the tab never shows. The screen reports the live unread
  // count through a window event so the tab badge follows it.
  const hasFormEntries = !!(config.form_entries && config.form_entries.available);
  const [entriesUnread, setEntriesUnread] = useState(() => parseInt((config.form_entries || {}).unread, 10) || 0);

  useEffect(() => {
    const onUnread = (event) => setEntriesUnread(parseInt(event.detail, 10) || 0);
    window.addEventListener('skyaddons:form-entries-unread', onUnread);
    return () => window.removeEventListener('skyaddons:form-entries-unread', onUnread);
  }, []);

  // `more: true` tabs live in TopNav's "More" menu (the row overflowed at 12 tabs).
  // Built once — rebuilding it every render replaces all 10 icon and tab
  // elements, forcing the whole layout to re-render on every state change.
  const DashboardData = useMemo(() => [
    {
      label: __('Dashboard', 'sky-elementor-addons'),
      value: "dashboard",
      icon: <Icon name="gaugeHigh" className="h-5 w-5" />,
      desc: <Welcome />,
    },
    {
      label: __('Widgets', 'sky-elementor-addons'),
      value: "widgets",
      icon: <Icon name="tableCellsLarge" className="h-5 w-5" />,
      desc: <Widgets />,
    },
    {
      label: __('Extensions', 'sky-elementor-addons'),
      value: "extensions",
      icon: <Icon name="puzzlePiece" className="h-5 w-5" />,
      desc: <Extensions />,
    },
    {
      label: __('Integrations', 'sky-elementor-addons'),
      value: "thirdparty",
      icon: <Icon name="plug" className="h-5 w-5" />,
      desc: <ThirdParty />,
    },
    {
      label: __('API Settings', 'sky-elementor-addons'),
      value: "api",
      more: true,
      icon: <Icon name="key" className="h-5 w-5" />,
      desc: <API />,
    },
    {
      label: __('Theme Builder', 'sky-elementor-addons'),
      value: "theme_builder",
      icon: <Icon name="layoutTemplate" className="h-5 w-5" />,
      desc: <ThemeBuilder />,
    },
    {
      label: __('Starter Sites', 'sky-elementor-addons'),
      value: "starter_sites",
      icon: <Icon name="layerGroup" className="h-5 w-5" />,
      desc: <StarterSites />,
    },
    {
      label: __('Custom Scripts', 'sky-elementor-addons'),
      value: "custom_scripts",
      more: true,
      icon: <Icon name="code" className="h-5 w-5" />,
      desc: <CustomScripts />,
    },
    hasFormEntries ? {
      label: __('Form Entries', 'sky-elementor-addons'),
      value: "form_entries",
      more: true,
      icon: <Icon name="inbox" className="h-5 w-5" />,
      badge: entriesUnread,
      desc: <FormEntries />,
    } : null,
    {
      label: __('Advanced', 'sky-elementor-addons'),
      value: "advanced",
      icon: <Icon name="slidersHorizontal" className="h-5 w-5" />,
      desc: <Advanced />,
    },
    hideLicenseTab ? null : {
      label: config.pro_init ? __('License', 'sky-elementor-addons') : __('Get Pro', 'sky-elementor-addons'),
      value: "license",
      icon: <Icon name="crown" className="h-5 w-5" />,
      desc: config.pro_init ? <License /> : <GetPro />,
    },
    {
      label: __('Help & Support', 'sky-elementor-addons'),
      value: "faqs",
      more: true,
      icon: <Icon name="circleQuestion" className="h-5 w-5" />,
      desc: <FAQs />,
    },
  ].filter(Boolean), [config.pro_init, hideLicenseTab, hasFormEntries, entriesUnread]);

  const [activeTab, setActiveTab] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash && DashboardData.some(item => item.value === hash)) {
      return hash;
    }
    const stored = localStorage.getItem(pluginNameWithoutSpace + "ActiveTab");
    if (stored && DashboardData.some(item => item.value === stored)) {
      return stored;
    }
    return "dashboard";
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const savedState = localStorage.getItem(pluginNameWithoutSpace + "SidebarOpen");
    return savedState !== null ? savedState === "true" : true;
  });

  const [isLargeScreen, setIsLargeScreen] = useState(
    () => window.matchMedia(LARGE_SCREEN_QUERY).matches
  );

  // Listen for hash changes in URL
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      // Only update if hash corresponds to a valid tab
      if (hash && DashboardData.some(item => item.value === hash)) {
        setActiveTab(hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    // Check hash on initial load
    handleHashChange();

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [DashboardData]);

  // matchMedia only fires when the 1280px boundary is actually crossed —
  // a resize listener would re-render the whole dashboard on every pixel.
  useEffect(() => {
    const mediaQuery = window.matchMedia(LARGE_SCREEN_QUERY);
    const handleChange = (event) => setIsLargeScreen(event.matches);

    setIsLargeScreen(mediaQuery.matches);

    // addListener is the Safari < 14 fallback.
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    localStorage.setItem(pluginNameWithoutSpace + "ActiveTab", activeTab);
    // Guard the write so it can't bounce back through the hashchange listener.
    if (window.location.hash.replace('#', '') !== activeTab) {
      window.location.hash = activeTab;
    }
  }, [activeTab, pluginNameWithoutSpace]);

  useEffect(() => {
    localStorage.setItem(pluginNameWithoutSpace + "SidebarOpen", isSidebarOpen);
  }, [isSidebarOpen, pluginNameWithoutSpace]);

  const handleTabClick = (value) => {
    setActiveTab(value);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  return (
    <>
      <Nav />
      <DashboardLayout
        data={DashboardData}
        activeTab={activeTab}
        onTabClick={handleTabClick}
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isLargeScreen={isLargeScreen}
      />
      <Footer />
    </>
  );
};

export default Dashboard;
