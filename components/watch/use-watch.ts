'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { call } from '@/lib/call';

export type Ask = { id: string; at_ms: number; kind: 'approve' | 'choice' | 'text'; prompt: string; options: string[] };
export type Comment = {
  id: string;
  parent_id: string | null;
  author: string;
  body: string;
  at_ms: number;
  resolved_at: string | null;
  created_at: string;
  mine: boolean;
};
export type Answer = { ask_id: string; author: string; choice: string | null; body: string; created_at: string };
export type Data = {
  video: any;
  sender: string;
  owner: boolean;
  named: boolean;
  can_comment: boolean;
  can_download: boolean;
  asks: Ask[];
  answers: Answer[];
  comments: Comment[];
  chapters: { id: string; at_ms: number; title: string }[];
};

/** Everything the watch page shows, refreshed every few seconds. `key` belongs to a share link, `view` to a signed-in viewer. */
export function useWatch(first: Data, key?: string, view?: string | null) {
  const [data, setData] = useState(first);
  const [gone, setGone] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const id = first.video.id as string;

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
      setData(await call<Data>(`watch/${id}${q()}`));
    } catch (e: any) {
      if ([401, 404, 410].includes(e.status)) setGone(e.message);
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
