import type { Line, Span } from './types';

type Timed = { at: number; end: number };

/** What is left of a list of moments after a trim, counted from the new start. */
export const keepInside = <T extends Timed>(items: T[], kept: Span): T[] =>
  items.filter(x => x.at >= kept.start && x.end <= kept.end).map(x => ({ ...x, at: x.at - kept.start, end: x.end - kept.start }));

/** Words spoken in a silenced part must leave the transcript too. */
export const withoutSilenced = (lines: Line[], silenced: Span[]) =>
  lines.filter(line => !silenced.some(s => line.at < s.end && line.end > s.start));
