import React from 'react';

const SidebarShell = ({ isMobile, isSidebarOpen, bookQaMode = false, children }) => {
  // Mobile navigation is owned by the top-right Controls button; the sidebar is desktop-only.
  // Keeping a second drawer with the same controls duplicated navigation and
  // consumed scarce viewport space, so the sidebar is desktop-only.
  if (isMobile) return null;

  const openWidthClass = 'w-72 shadow-md';
  // The compact Book toolbar can render before the app's resize frame updates isMobile.
  const displayClass = bookQaMode ? 'hidden md:flex' : 'flex';

  return (
    <aside aria-label="Workspace controls" data-nav-sidebar="desktop" inert={!isSidebarOpen} className={`shrink-0 border-r border-slate-200/90 dark:border-slate-800 ${displayClass} flex-col bg-white dark:bg-slate-900 overflow-hidden relative h-full z-40 transition-[width,border-color,box-shadow] duration-300 ease-out ${isSidebarOpen ? openWidthClass : 'w-0 border-r-0 shadow-none'}`}>
      {children}
    </aside>
  );
};

export default SidebarShell;
