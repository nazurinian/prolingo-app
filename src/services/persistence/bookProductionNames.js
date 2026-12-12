export const BOOK_ROUTE_DB = 'prolingo_book_route_v1';
export const BOOK_PREFERENCES_DB = 'prolingo_book_preferences_v1';
export const BOOK_WRITER_LOCK = 'prolingo-book-writers';
export const BOOK_ROUTE_CHANNEL = 'prolingo-book-route-change';
export const isProductionBookLibrary = name => typeof name === 'string'
  && /^prolingo_book_library_v2_[a-f0-9-]{36}$/u.test(name);
export const newProductionBookLibrary = () => 'prolingo_book_library_v2_' + crypto.randomUUID();
