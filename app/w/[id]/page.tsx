import { Library } from '@/components/library/library';
import type { Workspace } from '@/lib/types';
import { library } from '@/server/library';
import { orMissing, plain, signedIn } from '@/server/pages';
export const metadata = { title: 'Your loops' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await signedIn(`/w/${id}`);
  return <Library first={plain<Workspace>(await orMissing(library(id, u)))} />;
}
