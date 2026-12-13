import { noteProgressFailure, readProgressMap } from '../services/progress/progressBackupService.js';
import { useCallback, useEffect, useState } from 'react';
import { withTableWriter } from '../services/persistence/tableWriter.js';

export function useProgressMap(sessionOnly, key, field, load, save) {
  const read = useCallback(() => readProgressMap(window.localStorage, key, field, load), [key, field, load]);
  const [map, setMap] = useState(() => {
    if (sessionOnly) return {};
    try { return read(); } catch { return {}; }
  });
  useEffect(() => {
    if (sessionOnly) return;
    const sync = event => {
      if (event.key && event.key !== key) return;
      try { setMap(read()); } catch (error) { console.warn(error); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [sessionOnly, key, read]);
  const change = useCallback(action => {
    // Reset and restore publish maps after their own durable transaction.
    if (sessionOnly || typeof action !== 'function') return setMap(action);
    void withTableWriter(() => {
      const next = action(read());
      const result = save({ storage: window.localStorage, [field]: next });
      if (!result.saved) {
        noteProgressFailure(window.localStorage);
        throw result.error ?? Error('Storage unavailable');
      }
      setMap(result[field]);
    }).catch(error => window.alert('Progress could not be saved. ' + error.message));
  }, [sessionOnly, read, save, field]);
  return [map, change];
}
