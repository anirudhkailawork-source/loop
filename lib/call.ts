export class ApiError extends Error {
  constructor(
    public status: number,
    m: string,
  ) {
    super(m);
  }
}
const WAIT_MS = 25_000;
const SAFE_WAIT_MS = [5_000, 8_000, 12_000];
/**
 * All API calls go through here, so every error reaches the person as a readable sentence.
 * Reading, and anything marked `repeatable`, is tried again when a connection goes silent. The server must treat a repeat as the same request.
 */
export async function call<T = unknown>(path: string, method = 'GET', body?: unknown, repeatable = method === 'GET'): Promise<T> {
  const waits = repeatable ? SAFE_WAIT_MS : [WAIT_MS];
  let r: Response | undefined;
  let problem: unknown;
  for (const wait of waits)
    try {
      r = await fetch(`/api/${path}`, {
        method,
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(wait),
      });
      break;
    } catch (e) {
      problem = e;
    }
  if (!r) {
    if (problem instanceof Error && problem.name === 'TimeoutError')
      throw new ApiError(0, 'Loop took too long to answer. Please try again.');
    throw new ApiError(0, 'You seem to be offline. Check your connection and try again.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, j.error || 'Something went wrong. Please try again.');
  return j as T;
}
/** Marks an upload as complete. Safe to repeat, so a lost reply or a stuck request never costs someone their recording. */
export async function finishUpload(up: { asset: string; key: string }, body: unknown) {
  for (let n = 0; ; n++)
    try {
      const r = await fetch(`/api/assets/${up.asset}/finish?k=${up.key}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12_000 * (n + 1)),
      });
      const reply = await r.json().catch(() => ({}));
      if (r.ok) return;
      throw new ApiError(r.status, reply.error || 'Something went wrong. Please try again.');
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (n >= 5 || (status >= 400 && status < 500 && status !== 429))
        throw status ? e : new ApiError(0, 'We could not reach Loop. Your recording is safe, please try again.');
      await new Promise(r => setTimeout(r, 800 * 2 ** n));
    }
}
export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};
export const ago = (d: string | Date) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  return s < 60
    ? 'just now'
    : s < 3600
      ? `${Math.floor(s / 60)} min ago`
      : s < 86400
        ? `${Math.floor(s / 3600)} h ago`
        : new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
