import GuestPlayer from '@components/library/GuestPlayer';
import { listGuestTracks } from '@services/featured';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const tracks = await listGuestTracks();
  return <GuestPlayer tracks={tracks} />;
}
