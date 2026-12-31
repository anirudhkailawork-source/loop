import { Paper } from '@/components/paper';

export const metadata = { title: 'Privacy' };
export default function Page() {
  return (
    <Paper
      title="Privacy"
      parts={[
        [
          'What we keep',
          'Your name, your email address, a scrambled form of your password that cannot be read back, and what you make here: videos, questions, answers and comments.',
        ],
        [
          'Who can see a video',
          'A new video is private. Someone else can watch it only if you share it with your workspace or give them a link. You can turn a link off at any time.',
        ],
        [
          'What the sender sees',
          'When you watch a video, its owner sees the name you gave, which parts you watched, and your answers and comments.',
        ],
        ['Where it is kept', 'Loop runs on Vercel, and its database and videos are stored with Supabase, both in Ireland.'],
        ['Cookies', 'One cookie, to keep you signed in for up to 30 days. There are no ads and no trackers.'],
        [
          'Live transcript',
          'It is off until you turn it on. Your browser then turns speech into text, and some browsers send the sound to their maker to do that.',
        ],
        [
          'Protection against misuse',
          'We count sign-ups and sign-ins using a scrambled form of the internet address they came from.',
        ],
        [
          'Deleting',
          'Delete a video, or your whole account, whenever you like. Comments and answers you left on other people’s videos stay with those videos, under the name you used.',
        ],
      ]}
    />
  );
}
