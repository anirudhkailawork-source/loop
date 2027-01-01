import { z } from 'zod';
import { ms, text } from './http';

/** A question pinned to a moment. */
export const QUESTION = z
  .object({ at_ms: ms, kind: z.enum(['approve', 'choice', 'text']), prompt: text(300), options: z.array(text(80)).max(6).default([]) })
  .refine(a => a.kind !== 'choice' || a.options.length >= 2, 'add at least two options');
