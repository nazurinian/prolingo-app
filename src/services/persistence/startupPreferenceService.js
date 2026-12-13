export const STARTUP_PREFERENCE_STORAGE_KEY = 'prolingo:startup-preferences:v1';
export const APP_VIEW_SESSION_KEY = 'prolingo:view:v1';
export const APP_MODE_SESSION_KEY = 'prolingo:mode:v1';
export const SMART_RESUME_INACTIVITY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const STARTUP_MODES = Object.freeze({
  LANDING: 'landing',
  SMART_RESUME: 'smart-resume',
  TABLE: 'table',
  BOOK: 'book',
  LAST_ENVIRONMENT: 'last-environment'
});

export const STARTUP_MODE_OPTIONS = Object.freeze([
  {
    id: STARTUP_MODES.LANDING,
    label: 'Landing Page',
    shortLabel: 'Landing Page',
    description: 'Always start on the ProLingo home screen.'
  },
  {
    id: STARTUP_MODES.SMART_RESUME,
    label: 'Smart Resume',
    shortLabel: 'Smart Resume',
    description: 'Show Landing on first visit or after 7 days away; otherwise resume your last environment.'
  },
  {
    id: STARTUP_MODES.TABLE,
    label: 'Always open Table',
    shortLabel: 'Table',
    description: 'Launch directly into Table vocabulary study.'
  },
  {
    id: STARTUP_MODES.BOOK,
    label: 'Always open Book',
    shortLabel: 'Book',
    description: 'Launch directly into Book structured reading.'
  },
  {
    id: STARTUP_MODES.LAST_ENVIRONMENT,
    label: 'Last Environment',
    shortLabel: 'Last Environment',
    description: 'Resume your last supported environment (Table or Book).'
  }
]);

const VALID_MODES = new Set(Object.values(STARTUP_MODES));
const SUPPORTED_ENVIRONMENTS = new Set(['table', 'text']);
const SESSION_ENVIRONMENTS = new Set(['table', 'text', 'legacy']);

const DEFAULT_PREFERENCE = Object.freeze({
  schemaVersion: 1,
  mode: STARTUP_MODES.LANDING,
  lastEnvironment: null,
  lastActiveAt: null
});

const listeners = new Set();
const notifyListeners = () => {
  for (const listener of listeners) {
    try { listener(); } catch { /* ignore listener errors */ }
  }
};

export const normalizeStartupPreference = (raw) => {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCE };
  const mode = VALID_MODES.has(raw.mode) ? raw.mode : STARTUP_MODES.LANDING;
  const lastEnvironment = SUPPORTED_ENVIRONMENTS.has(raw.lastEnvironment) ? raw.lastEnvironment : null;
  const lastActiveAt = Number.isFinite(raw.lastActiveAt) && raw.lastActiveAt > 0 ? raw.lastActiveAt : null;
  return { schemaVersion: 1, mode, lastEnvironment, lastActiveAt };
};

export const loadStartupPreference = (storage = globalThis?.localStorage) => {
  if (!storage) return { ...DEFAULT_PREFERENCE };
  try {
    const raw = storage.getItem(STARTUP_PREFERENCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCE };
    return normalizeStartupPreference(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFERENCE };
  }
};

export const saveStartupPreference = (patch, storage = globalThis?.localStorage) => {
  const current = loadStartupPreference(storage);
  const next = normalizeStartupPreference({ ...current, ...(patch || {}) });
  if (storage) {
    try {
      storage.setItem(STARTUP_PREFERENCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota/private-mode storage errors */
    }
  }
  notifyListeners();
  return next;
};

export const updateStartupMode = (mode, storage = globalThis?.localStorage) => (
  saveStartupPreference({ mode: VALID_MODES.has(mode) ? mode : STARTUP_MODES.LANDING }, storage)
);

export const recordStartupEnvironmentActivity = (environment, { now = Date.now(), storage = globalThis?.localStorage } = {}) => {
  if (!SUPPORTED_ENVIRONMENTS.has(environment)) return loadStartupPreference(storage);
  return saveStartupPreference({ lastEnvironment: environment, lastActiveAt: now }, storage);
};

export const subscribeStartupPreference = (listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const readSessionMode = (session = globalThis?.sessionStorage) => {
  if (!session) return null;
  try {
    const value = session.getItem(APP_MODE_SESSION_KEY);
    return SESSION_ENVIRONMENTS.has(value) ? value : null;
  } catch {
    return null;
  }
};

export const writeSessionNavigation = ({ view, mode }, session = globalThis?.sessionStorage) => {
  if (!session) return;
  try {
    if (view === 'app') session.setItem(APP_VIEW_SESSION_KEY, 'app');
    else if (view === 'landing') session.removeItem(APP_VIEW_SESSION_KEY);
    if (mode && SESSION_ENVIRONMENTS.has(mode)) session.setItem(APP_MODE_SESSION_KEY, mode);
  } catch {
    /* ignore sessionStorage failures */
  }
};

/**
 * Resolve initial SPA view ('landing' | 'app') and target mode ('table' | 'text' | 'legacy')
 * according to the persisted Startup Preferences and same-tab session continuity.
 */
export const resolveInitialStartupState = ({
  isolatedBook = false,
  uatTable = false,
  now = Date.now(),
  storage = globalThis?.localStorage,
  session = globalThis?.sessionStorage
} = {}) => {
  if (isolatedBook) return { view: 'app', mode: 'text' };
  if (uatTable) return { view: 'app', mode: 'table' };

  const pref = loadStartupPreference(storage);
  const lastSupported = pref.lastEnvironment;

  // Same-tab reload preserves the active app view and current environment.
  try {
    if (session?.getItem(APP_VIEW_SESSION_KEY) === 'app') {
      const sessionMode = readSessionMode(session);
      return { view: 'app', mode: sessionMode || lastSupported || 'table' };
    }
  } catch {
    /* ignore sessionStorage read errors */
  }

  switch (pref.mode) {
    case STARTUP_MODES.TABLE:
      return { view: 'app', mode: 'table' };
    case STARTUP_MODES.BOOK:
      return { view: 'app', mode: 'text' };
    case STARTUP_MODES.LAST_ENVIRONMENT:
      return lastSupported
        ? { view: 'app', mode: lastSupported }
        : { view: 'landing', mode: 'table' };
    case STARTUP_MODES.SMART_RESUME: {
      const inactiveTooLong = !pref.lastActiveAt || (now - pref.lastActiveAt) >= SMART_RESUME_INACTIVITY_MS;
      return lastSupported && !inactiveTooLong
        ? { view: 'app', mode: lastSupported }
        : { view: 'landing', mode: lastSupported || 'table' };
    }
    case STARTUP_MODES.LANDING:
    default:
      return { view: 'landing', mode: lastSupported || 'table' };
  }
};

export const getStartupModeMeta = (mode) => (
  STARTUP_MODE_OPTIONS.find(option => option.id === mode) || STARTUP_MODE_OPTIONS[0]
);
