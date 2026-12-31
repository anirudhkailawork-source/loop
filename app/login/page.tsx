import { Account, Gate } from '@/components/forms';
const safe = (n?: string) => (n && /^\/(?![\/\\])[\w\-\/?=&.]*$/.test(n) ? n : '/home');
export const metadata = { title: 'Sign in' };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Gate
      line={
        <>
          Pick up
          <br />
          where you
          <br />
          left off
        </>
      }
    >
      <Account mode="login" next={safe((await searchParams).next)} />
    </Gate>
  );
}
