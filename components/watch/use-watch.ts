'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, call } from '@/lib/call';
import type { Watched } from '@/lib/types';

/** Everything the watch page shows, refreshed every few seconds. `key` belongs to a share link, `view` to a signed-in viewer. */
export function useWatch(first: Watched, key?: string, view?: string | null) {
  const [data, setData] = useState(first);
  const [gone, setGone] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const id = first.video.id;

  const q = useCallback(
    (extra = '') => {
      const params = new URLSearchParams(extra);
      if (key) params.set('k', key);
      if (view) params.set('view', view);
      const s = params.toString();
      return s ? `?${s}` : '';
    },
    [key, view],
  );

  const refresh = useCallback(async () => {
    try {
      setData(await call<Watched>(`watch/${id}${q()}`));
    } catch (e) {
      if (e instanceof ApiError && [401, 404, 410].includes(e.status)) setGone(e.message);
    }
  }, [id, q]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 8000);
    return () => clearInterval(timer);
  }, [refresh]);

  return { data, gone, refresh, q, id, video };
}
export type W = ReturnType<typeof useWatch>;
