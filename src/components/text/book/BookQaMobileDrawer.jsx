import React from 'react';
import { BookQaNavigationContent } from './BookQaSidebar.jsx';

export default function BookQaMobileDrawer(props) {
  return (
    <div
      data-book-qa-mobile-drawer="true"
      className="min-h-full bg-white dark:bg-slate-900 pb-6"
    >
      <BookQaNavigationContent {...props} compact={false} />
    </div>
  );
}
