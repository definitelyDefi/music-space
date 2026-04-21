import {useState, useCallback, useRef, useEffect} from "react";
import useSSEStream from "./useSSEStream";

type Track = {title: string; artist: string};
type OverlapArtist = {name: string; score: number; [key: string]: any};
type Seed = {name: string; query: string};

export default function useSuperRecommendations({
  q1,
  q2,
  type,
  shuffle,
  includeOriginal,
  newReleasesOnly,
  decade,
}: {
  q1: string;
  q2: string;
  type: "track" | "artist";
  shuffle: boolean;
  includeOriginal: boolean;
  newReleasesOnly: boolean;
  decade: string | null;
}) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [overlapArtists, setOverlapArtists] = useState<OverlapArtist[]>([]);
  const [seeds, setSeeds] = useState<Seed[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const env = import.meta.env;
  const seenKeys = useRef(new Set<string>());

  const retry = useCallback(() => {
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  const params = new URLSearchParams({
    q1, q2, type,
    limit: "40",
    shuffle: String(shuffle),
    include_original: String(includeOriginal),
    new_releases_only: String(newReleasesOnly && !decade),
  });
  if (decade) params.set("decade", decade);

  const url = q1 && q2 ? `${env.VITE_BACKEND_URL}/recommendations/by-multi?${params}&_retry=${retryCount}` : null;

  useEffect(() => {
    if (!url) return;
    setTracks([]);
    setOverlapArtists([]);
    setSeeds([]);
    setError(null);
    setLoading(true);
    seenKeys.current = new Set();
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  useSSEStream(url, {
    onMessage: (raw) => {
      try {
        const data = JSON.parse(raw);
        if (data.seeds) setSeeds(data.seeds);
        if (data.overlap_artists) setOverlapArtists(data.overlap_artists);
        if (data.track) {
          const t = data.track;
          const key = `${t.title?.toLowerCase()}|${t.artist?.toLowerCase()}`;
          if (!seenKeys.current.has(key)) {
            seenKeys.current.add(key);
            setTracks((prev) => [...prev, t]);
          }
        }
        if (data.error) {
          setLoading(false);
          setError(data.error);
        }
      } catch {}
    },
    onDone: () => setLoading(false),
    onError: () => {
      setLoading(false);
      setError("Failed to load. Check your connection and try again.");
    },
  });

  return {tracks, overlapArtists, seeds, loading, error, retry};
}
