import { Account, Gate } from '@/components/forms';
const safe = (n?: string) => (n && /^\/(?![\/\\])[\w\-\/?=&.]*$/.test(n) ? n : '/home');
export const metadata = { title: 'Create account' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Gate
      line={
        <>
          Fewer
          <br />
          meetings.
          <br />
          More
          <br />
          answers.
        </>
      }
    >
      <Account mode="signup" next={safe((await searchParams).next)} />
    </Gate>
  );
}
