import { useCallback, useEffect, useRef } from 'react';

export function useVisiblePolling(load: () => Promise<void>, enabled = true) {
  const active = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async (afterCurrent = false) => {
    if (!enabled) return Promise.resolve();
    if (afterCurrent && active.current) await active.current;
    if (!active.current) {
      active.current = load().finally(() => { active.current = null; });
    }
    return active.current;
  }, [load, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const visibleRefresh = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    if (document.visibilityState === 'visible') void refresh(true);
    const timer = window.setInterval(visibleRefresh, 5000);
    window.addEventListener('focus', visibleRefresh);
    document.addEventListener('visibilitychange', visibleRefresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', visibleRefresh);
      document.removeEventListener('visibilitychange', visibleRefresh);
    };
  }, [enabled, refresh]);

  return refresh;
}
