import React from 'react';
import { BookQaNavigationContent } from './BookQaSidebar.jsx';

export default function BookQaMobileDrawer(props) {
  return (
    <div
      data-book-qa-mobile-drawer="true"
      className="min-h-full bg-slate-50 dark:bg-slate-900 pb-6"
    >
      <div className="mx-2 mt-1 overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-xs">
        <BookQaNavigationContent {...props} compact={false} />
      </div>
    </div>
  );
}
