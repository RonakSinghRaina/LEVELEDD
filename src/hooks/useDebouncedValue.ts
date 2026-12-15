import { useEffect, useState } from 'react';

/**
 * Debounces rapidly changing string values (such as search inputs)
 * to keep filtering responsive without redundant intermediate renders.
 */
export function useDebouncedValue<T>(value: T, delayMs = 150): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
