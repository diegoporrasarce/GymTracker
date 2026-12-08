import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { subscribe } from '@/db/client';

/**
 * Ejecuta una consulta asíncrona y la repite al enfocar la pantalla
 * y cada vez que se escribe en la base de datos (`invalidate()`).
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; reload: () => void } {
  const [data, setData] = useState<T>();
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });
  const seq = useRef(0);

  const reload = useCallback(() => {
    const id = ++seq.current;
    fnRef
      .current()
      .then((result) => {
        if (id === seq.current) setData(result);
      })
      .catch((error: unknown) => console.warn('[useQuery]', error));
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps);
  useFocusEffect(reload);
  useEffect(() => subscribe(reload), [reload]);

  return { data, reload };
}
