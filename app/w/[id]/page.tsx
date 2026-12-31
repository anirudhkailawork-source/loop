import { Library } from '@/components/library/library';
import { library } from '@/server/api';
import { orMissing, plain, signedIn } from '@/server/pages';
export const metadata = { title: 'Your loops' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    u = await signedIn(`/w/${id}`);
  return <Library first={plain(await orMissing(library(id, u)))} />;
}
