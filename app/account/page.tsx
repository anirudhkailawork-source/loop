import { redirect } from 'next/navigation';
import { AccountSettings } from '@/components/account';
import { currentUser } from '@/server/auth';

export const metadata = { title: 'Account settings' };
export default async function Page() {
  const user = await currentUser();
  if (!user) redirect('/login?next=%2Faccount');
  return <AccountSettings name={user.name} email={user.email} />;
}
