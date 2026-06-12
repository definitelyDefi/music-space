import {useEffect, useRef, useState, useCallback} from "react";
import useSearchHistory from "./useSearchHistory";
import type {Track} from "~/types";

const PAGE_SIZE = 20;

export default function useRecommendations({
  type,
  query,
  shuffle,
  includeOriginal = true,
  depth = 1,
  newReleasesOnly = false,
  decade = null,
  undergroundOnly = false,
  userId,
}: {
  type: "track" | "artist";
  query: string;
  shuffle: boolean;
  includeOriginal?: boolean;
  depth?: number;
  newReleasesOnly?: boolean;
  decade?: string | null;
  undergroundOnly?: boolean;
  userId?: string;
}) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [artist, setArtist] = useState<any>(null);
  const [artistEnriching, setArtistEnriching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const seenRef = useRef<Set<string>>(new Set());
  const settingsKeyRef = useRef<string>("");
  const hasMoreRef = useRef(true);
  const loadingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {addSearch} = useSearchHistory();
  const env = import.meta.env;

  const settingsKey = `${type}|${query}|${shuffle}|${includeOriginal}|${depth}|${newReleasesOnly}|${decade}|${undergroundOnly}|${retryCount}`;

  const retry = useCallback(() => {
    setError(null);
    setRetryCount((c) => c + 1);
  }, []);

  // Reset everything when query/settings/retry change.
  useEffect(() => {
    if (!query) return;
    setTracks([]);
    setArtists([]);
    setArtist(null);
    setArtistEnriching(false);
    setError(null);
    seenRef.current = new Set();
    hasMoreRef.current = true;
    setHasMore(true);
    loadingRef.current = false;
    setPage(0);
  }, [settingsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch — runs when settings change OR page increments.
  useEffect(() => {
    if (!query) return;

    const isNewSearch = settingsKey !== settingsKeyRef.current;
    settingsKeyRef.current = settingsKey;

    if (isNewSearch && page !== 0) return;

    loadingRef.current = true;
    setLoading(true);

    // Safety timeout — certain filter combos (underground+new releases, depth 3) can stall forever
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      source.close();
      loadingRef.current = false;
      setLoading(false);
      hasMoreRef.current = false;
      setHasMore(false);
      if (receivedCount === 0) {
        setError("No results found for this combination of filters. Try loosening the settings.");
      }
    }, 28000);

    let receivedCount = 0;
    const offset = page * PAGE_SIZE;

    const params = new URLSearchParams({
      [type]: query,
      limit: String(PAGE_SIZE),
      offset: String(offset),
      shuffle: String(shuffle),
      include_original: String(includeOriginal),
      depth: String(depth),
      new_releases_only: String(newReleasesOnly && !decade),
      underground_only: String(undergroundOnly),
    });
    if (decade) params.set("decade", decade);
    if (userId) params.set("user_id", userId);

    const url = `${env.VITE_BACKEND_URL}/recommendations/by-${type}?${params}`;
    const source = new EventSource(url);

    source.onmessage = (event) => {
      if (event.data === "[DONE]") {
        source.close();
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        if (receivedCount < PAGE_SIZE) {
          hasMoreRef.current = false;
          setHasMore(false);
        }
        loadingRef.current = false;
        setLoading(false);
        setArtistEnriching(false);
        return;
      }
      try {
        const data = JSON.parse(event.data);
        if (data.track) {
          const t = data.track;
          const key = `${t.title?.toLowerCase()}|${t.artist?.toLowerCase()}`;
          if (!seenRef.current.has(key)) {
            seenRef.current.add(key);
            setTracks((prev) => [...prev, t]);
            receivedCount++;
          }
        }
        if (page === 0) {
          if (data.recommended_artists) {
            // Normalize links object → flat url fields expected by ArtistCard
            setArtists(data.recommended_artists.map((a: any) => ({
              ...a,
              spotify_url: a.spotify_url ?? a.links?.spotify,
              deezer_url: a.deezer_url ?? a.links?.deezer,
              lastfm_url: a.lastfm_url ?? a.links?.lastfm,
            })));
          }
          if (data.artist) {
            setArtist((prev: any) => prev ?? data.artist);
            setArtistEnriching(true);
          }
          if (data.artist_enriched) {
            setArtist(data.artist_enriched);
            setArtistEnriching(false);
          }
        }
      } catch {
        // ignore parse errors
      }
    };

    source.onerror = () => {
      source.close();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      hasMoreRef.current = false;
      loadingRef.current = false;
      setHasMore(false);
      setLoading(false);
      if (receivedCount === 0) {
        setError("Failed to load recommendations. Check your connection and try again.");
      }
    };

    if (page === 0) addSearch(query);

    return () => {
      source.close();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [settingsKey, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(() => {
    if (!hasMoreRef.current || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setPage((prev) => prev + 1);
  }, []);

  return {tracks, artists, artist, artistEnriching, loading, hasMore, error, retry, loadMore};
}
