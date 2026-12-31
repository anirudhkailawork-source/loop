import { clock } from '@/lib/call';
import type { Data } from '../watch/use-watch';

/** The whole loop as plain text, for a ticket or a document. */
export function asText({ video: v, asks, answers, chapters, comments }: Data) {
  const list = (title: string, lines: string[]) => (lines.length ? `## ${title}\n${lines.join('\n')}` : '');
  return [
    `# ${v.title}`,
    v.description,
    v.outcome && `**Decision:** ${v.outcome}`,
    list(
      'Questions',
      asks.flatMap(a => [
        `- [${clock(a.at_ms)}] ${a.prompt}`,
        ...answers.filter(x => x.ask_id === a.id).map(x => `  - ${x.author}: ${[x.choice, x.body].filter(Boolean).join('. ')}`),
      ]),
    ),
    list(
      'Chapters',
      chapters.map(c => `- [${clock(c.at_ms)}] ${c.title}`),
    ),
    list(
      'Comments',
      comments.map(c => `- [${clock(c.at_ms)}] ${c.author}: ${c.body}`),
    ),
    list(
      'Transcript',
      v.transcript.map((l: any) => `[${clock(l.at)}] ${l.text}`),
    ),
  ]
    .filter(Boolean)
    .join('\n\n');
}
