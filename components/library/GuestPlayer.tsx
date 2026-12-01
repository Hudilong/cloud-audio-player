'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { FiUpload } from 'react-icons/fi';
import { PlayerContext } from '@/context/PlayerContext';
import TrackListView from '@components/tracks/TrackListView';
import { LibraryTrack } from '@app-types/libraryTrack';
import { UPLOAD_LOGIN_PATH } from '@utils/uploadNavigation';

export default function GuestPlayer({ tracks }: { tracks: LibraryTrack[] }) {
  const player = useContext(PlayerContext);
  if (!player) {
    throw new Error('GuestPlayer must be used within a PlayerProvider');
  }

  const handleSelect = (track: LibraryTrack) => {
    const index = tracks.findIndex((item) => item.id === track.id);
    if (index < 0) return;

    if (player.isShuffle) {
      player.applyShuffleToQueue(tracks, index, { force: true });
    } else {
      player.setQueue(tracks);
      player.setCurrentTrackIndex(index);
    }
    player.setTrack(track);
    player.setCurrentTime(0);
    player.setIsPlaying(true);
  };

  const handleAddToQueue = (track: LibraryTrack) => {
    player.setQueue((queue) =>
      queue.some((item) => item.id === track.id) ? queue : [...queue, track],
    );
  };

  const handlePlayNext = (track: LibraryTrack) => {
    player.setQueue((queue) => {
      const upcomingStart = player.currentTrackIndex + 1;
      const played = queue.slice(0, upcomingStart);
      if (played.some((item) => item.id === track.id)) return queue;

      return [
        ...played,
        track,
        ...queue.slice(upcomingStart).filter((item) => item.id !== track.id),
      ];
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold sm:text-3xl">Featured tracks</h1>
        <Link
          href={UPLOAD_LOGIN_PATH}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pastelPurple to-accentLight px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:shadow-glass"
        >
          <FiUpload aria-hidden="true" />
          Upload your own track
        </Link>
      </div>
      {tracks.length ? (
        <TrackListView
          tracks={tracks}
          onSelect={handleSelect}
          onAddToQueue={handleAddToQueue}
          onPlayNext={handlePlayNext}
        />
      ) : (
        <p className="text-sm text-muted">No featured tracks yet.</p>
      )}
    </div>
  );
}
