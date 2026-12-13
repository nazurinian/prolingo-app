import { useLayoutEffect, useRef } from 'react';
import { registerWork } from '../services/navigation/departure.js';

export function useWorkOwner(inspect) {
  const current = useRef(inspect);
  useLayoutEffect(() => { current.current = inspect; });
  useLayoutEffect(() => registerWork(reason => current.current(reason)), []);
}
