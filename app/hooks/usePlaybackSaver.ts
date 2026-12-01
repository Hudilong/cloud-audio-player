import { useCallback, useEffect, useMemo, useRef } from 'react';
import { LibraryTrack } from '@app-types/libraryTrack';
import { debounce } from '@utils/debounce';
import { getFriendlyMessage, parseApiError } from '@utils/apiError';
import { useToast } from '../context/ToastContext';

type RepeatMode = 'off' | 'queue' | 'track';

type Snapshot = {
  track: LibraryTrack | null;
  currentTime: number;
  isPlaying: boolean;
  queue: LibraryTrack[];
  currentTrackIndex: number;
  volume: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
};

export function usePlaybackSaver(snapshot: Snapshot, enabled: boolean) {
  const { notify } = useToast();
  const snapshotRef = useRef<Snapshot>(snapshot);
  const isDirtyRef = useRef(false);
  const enabledRef = useRef(enabled);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const {
    track,
    currentTime,
    isPlaying,
    queue,
    currentTrackIndex,
    volume,
    isShuffle,
    repeatMode,
  } = snapshot;

  useEffect(() => {
    snapshotRef.current = {
      track,
      currentTime,
      isPlaying,
      queue,
      currentTrackIndex,
      volume,
      isShuffle,
      repeatMode,
    };
    isDirtyRef.current = true;
  }, [
    track,
    currentTime,
    isPlaying,
    queue,
    currentTrackIndex,
    volume,
    isShuffle,
    repeatMode,
  ]);

  const persist = useCallback(async () => {
    const { current } = snapshotRef;
    if (!enabledRef.current || !current.track) return;
    if (!isDirtyRef.current) return;

    try {
      const res = await fetch('/api/playback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackId: current.track.id,
          trackKind: current.track.kind,
          position: current.currentTime,
          isPlaying: current.isPlaying,
          volume: current.volume,
          isShuffle: current.isShuffle,
          repeatMode: current.repeatMode,
          currentTrackIndex: current.currentTrackIndex,
          queue: current.queue.map((item) => ({
            id: item.id,
            kind: item.kind,
          })),
        }),
      });
      if (!res.ok) {
        const apiError = await parseApiError(res);
        const message = getFriendlyMessage(apiError);
        notify(message, { variant: 'error' });
        return;
      }

      isDirtyRef.current = false;
    } catch (err) {
      notify(getFriendlyMessage(err as Error), { variant: 'error' });
    }
  }, [notify]);

  const debouncedPersist = useMemo(() => debounce(persist, 400), [persist]);

  useEffect(() => {
    if (!enabled || !snapshot.isPlaying) {
      return () => {};
    }

    const interval = window.setInterval(() => {
      persist();
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [enabled, persist, snapshot.isPlaying]);

  return { persist, debouncedPersist };
}
