import type { Question } from './types';
export type Ready = Omit<Question, 'at_ms'>;
/** Ready-made starts. Each brings a title and questions that are pinned with one click while recording, and a request to send when you need the video from someone else. */
export const USES: { id: string; name: string; line: string; title: string; asks: Ready[]; want: { title: string; message: string } }[] = [
  {
    id: 'draft',
    name: 'Creator draft',
    line: 'Watch the draft together, without the call. Approve the hook, the claim and the ending where they happen.',
    title: 'Notes on your draft',
    asks: [
      { kind: 'choice', prompt: 'Which hook should open the video?', options: ['The first one', 'The second one'] },
      { kind: 'approve', prompt: 'Can you change this part before we post?', options: [] },
      { kind: 'text', prompt: 'When can you send the next version?', options: [] },
    ],
    want: {
      title: 'Your draft for the campaign',
      message: 'Show us the draft on your screen and talk us through it. Tell us which hook you would open with, and why.',
    },
  },
  {
    id: 'call',
    name: 'After the call',
    line: 'Send the walkthrough while it is fresh. See which decision is still missing, and from whom.',
    title: 'What we agreed, and what is next',
    asks: [
      { kind: 'approve', prompt: 'Did I get this right?', options: [] },
      { kind: 'choice', prompt: 'When should we start?', options: ['This week', 'Next week', 'Later'] },
      { kind: 'text', prompt: 'Who else needs to see this?', options: [] },
    ],
    want: {
      title: 'Show us how you do this today',
      message: 'Record your screen while you do the task the way you do it now. It does not need to be tidy.',
    },
  },
  {
    id: 'hire',
    name: 'Hiring task',
    line: 'Ask to see the work. Candidates record without an account, and you answer each one at the exact moment.',
    title: 'Feedback on your task',
    asks: [
      { kind: 'text', prompt: 'Why did you choose this approach?', options: [] },
      { kind: 'choice', prompt: 'Which time suits you for a call?', options: ['Morning', 'Afternoon', 'Evening'] },
    ],
    want: {
      title: 'Walk us through your work',
      message: 'Pick something you made. Show it, tell us what was hard, and what you would change now. Five minutes is plenty.',
    },
  },
  {
    id: 'ship',
    name: 'Ship check',
    line: 'Show the change and pin the yes. Cover the private parts, and everyone can read the decision afterwards.',
    title: 'Ready to ship?',
    asks: [
      { kind: 'approve', prompt: 'Is this ready to ship?', options: [] },
      { kind: 'text', prompt: 'What did I miss?', options: [] },
    ],
    want: { title: 'Show me the bug', message: 'Record what you did just before it went wrong. Cover anything private first.' },
  },
];
