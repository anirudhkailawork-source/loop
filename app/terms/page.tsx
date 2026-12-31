import { Paper } from '@/components/paper';

export const metadata = { title: 'Terms' };
export default function Page() {
  return (
    <Paper
      title="Terms"
      parts={[
        [
          'Your videos are yours',
          'You keep every right to what you record. You let Loop store it and show it to the people you share it with, and nothing more.',
        ],
        [
          'Record fairly',
          'Ask people before you record them. Do not share anything you have no right to share, or anything unlawful or harmful.',
        ],
        ['Your account', 'Keep your password to yourself. What is done from your account counts as done by you.'],
        ['Space', 'Each account has a limited amount of storage. Loop tells you when you are getting close.'],
        [
          'No guarantees',
          'We work to keep Loop running and your videos safe, but we cannot promise it will never fail. Keep your own copy of anything you cannot lose.',
        ],
        ['Leaving', 'You can delete your account at any time in Account settings. We may close accounts that break these terms.'],
      ]}
    />
  );
}
