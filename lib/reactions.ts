import type { Comment } from './types';

/** One tap instead of a sentence. A reaction is a comment that holds only one of these. */
export const REACTIONS = [
  { face: '👍', name: 'Thumbs up' },
  { face: '💜', name: 'Heart' },
  { face: '😂', name: 'Laugh' },
  { face: '🎉', name: 'Celebrate' },
];
export const isReaction = (c: Comment) => !c.parent_id && REACTIONS.some(r => r.face === c.body);
