export type ByteRange = { from: number; to: number };

/**
 * Reads a Range header for a file of `total` bytes, answering at most `max` of them.
 * `null` means the whole file was asked for, `'outside'` that there is nothing at that place.
 */
export function readRange(header: string | null, total: number, max: number): ByteRange | null | 'outside' {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(header ?? '') ?? [];
  if (!first && !last) return null;
  const from = first ? Number(first) : Math.max(0, total - Number(last)); // "-500" asks for the last 500 bytes
  const to = first && last ? Math.min(Number(last), total - 1) : total - 1;
  return from > to ? 'outside' : { from, to: Math.min(to, from + max - 1) };
}
