import { VideoPage } from '@/components/owner/video-page';
import { details } from '@/server/api';
import { videoFor } from '@/server/access';
import { orMissing, plain, signedIn } from '@/server/pages';
export const metadata = { title: 'Video' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params,
    u = await signedIn(`/v/${id}`),
    v = await orMissing(videoFor(id, u, 'view')),
    owner = v.owner_id === u.id;
  return (
    <VideoPage
      first={plain(await details({ video: v, view: null, user: u, link: null, owner, comment: true }))}
      space={v.workspace_id}
      fresh={!!(await searchParams).new}
    />
  );
}
