import { Shared } from '@/components/shared';
export const metadata = { title: 'Watch', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Shared token={(await params).token} embed={false} />;
}
