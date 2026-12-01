import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as stream } from '@/api/tracks/stream-url/route';
import { POST as upload } from '@/api/tracks/upload-url/route';
import { authOptions } from '@utils/authOptions';
import { guestTrackFilter, listGuestTracks } from '@services/featured';
import { UPLOAD_RETURN_PATH } from '@utils/uploadNavigation';

const { session, user, track, playlistEntries, sign } = vi.hoisted(() => ({
  session: vi.fn(),
  user: vi.fn(),
  track: vi.fn(),
  playlistEntries: vi.fn(),
  sign: vi.fn(),
}));

vi.mock('next-auth', () => ({ getServerSession: session }));
vi.mock('@utils/prisma', () => ({
  default: {
    user: { findUnique: user },
    track: { findUnique: track },
    playlistTrack: { findMany: playlistEntries },
  },
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: sign }));

const audio = {
  id: 'featured',
  title: 'Demo',
  artist: 'Test artist',
  album: null,
  genre: null,
  duration: 10,
  imageURL: null,
  imageBlurhash: null,
};
const streamRequest = () =>
  new NextRequest('http://localhost/api/tracks/stream-url?id=featured');

describe('guest playback', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.mockResolvedValue(null);
  });

  it('lists the curated queue without owner IDs or audio storage keys', async () => {
    playlistEntries.mockResolvedValue([{ track: audio }]);
    const result = await listGuestTracks();

    expect(playlistEntries).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          playlist: guestTrackFilter.playlistTracks.some.playlist,
          track: { user: guestTrackFilter.user },
        },
        orderBy: { position: 'asc' },
      }),
    );
    expect(result).toEqual([
      { ...audio, s3Key: '', kind: 'featured', isFeatured: true },
    ]);
  });

  it('signs a guest stream using the track returned by the Featured lookup', async () => {
    vi.stubEnv('BUCKET_NAME', 'test-bucket');
    vi.stubEnv('BUCKET_ACCESS_KEY_ID', 'test-key');
    vi.stubEnv('BUCKET_SECRET_ACCESS_KEY', 'test-secret');
    vi.stubEnv('BUCKET_REGION', 'auto');
    track.mockResolvedValue({ ...audio, s3Key: 'audio/demo.mp3' });
    sign.mockResolvedValue('https://storage.example.com/signed');
    try {
      const res = await stream(streamRequest());

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        streamURL: 'https://storage.example.com/signed',
      });
      expect(track).toHaveBeenCalledWith({
        where: {
          id: 'featured',
          ...guestTrackFilter,
        },
      });
      expect(sign).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          input: { Bucket: 'test-bucket', Key: 'audio/demo.mp3' },
        }),
        { expiresIn: 600 },
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('returns no stream URL when the track is outside the Featured playlist', async () => {
    track.mockResolvedValue(null);
    const res = await stream(streamRequest());

    expect(res.status).toBe(404);
    expect(sign).not.toHaveBeenCalled();
  });

  it('requires a session before issuing an upload URL', async () => {
    const res = await upload(
      new NextRequest('http://localhost/api/tracks/upload-url', {
        method: 'POST',
      }),
    );

    expect(res.status).toBe(401);
    expect(user).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it('keeps the upload intent on same-origin sign-in redirects', async () => {
    const baseUrl = 'https://streamstress.example';
    const redirect = authOptions.callbacks!.redirect!;

    await expect(redirect({ baseUrl, url: UPLOAD_RETURN_PATH })).resolves.toBe(
      baseUrl + UPLOAD_RETURN_PATH,
    );
    await expect(
      redirect({
        baseUrl,
        url: 'https://external.example' + UPLOAD_RETURN_PATH,
      }),
    ).resolves.toBe(baseUrl);
  });
});
