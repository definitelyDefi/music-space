import type {Route} from "./+types/home";
import {useSearchParams, useLocation} from "react-router-dom";
import {useState, useEffect, useMemo, useCallback} from "react";
import useRecommendations from "~/hooks/useRecommendations";
import useUserIdentity from "~/hooks/useUserIdentity";
import {useSignals} from "~/context/SignalContext";
import ArtistHeader from "~/components/track/ArtistHeader";
import TrackCard from "~/components/track/TrackCard";
import ArtistCard from "~/components/track/ArtistCard";
import TabsHeader from "~/components/ui/TabsHeader";
import Loader from "~/components/ui/Loader";
import PageWrapper from "~/components/ui/PageWrapper";
import ErrorBoundary from "~/components/ui/ErrorBoundary";
import {useSettings} from "~/context/SettingsContext";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {extractSpotifyId} from "~/hooks/useSpotifyActions";

export function meta({location}: Route.MetaArgs) {
  const params = new URLSearchParams(location.search);
  const q = params.get("q") || "";
  const type = params.get("type") === "artist" ? "artist" : "track";
  const label = type === "artist" ? "Artist" : "Track";
  const title = q ? `${q} — ${label} Recommendations | Music Space` : "Recommendations | Music Space";
  const description = q
    ? `Discover music similar to ${q}. Stream real-time recommendations from Spotify, Deezer, and Last.fm.`
    : "Stream real-time music recommendations from Spotify, Deezer, and Last.fm.";
  return [
    {title},
    {name: "description", content: description},
    {property: "og:title", content: title},
    {property: "og:description", content: description},
  ];
}

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL as string) || "/api";

function RecommendationsInner() {
  const [params] = useSearchParams();
  const location = useLocation();
  const query = params.get("q") || "";

  const typeParam = params.get("type");
  const pathType = location.pathname === "/artist" ? "artist" : "track";
  const type = (typeParam === "artist" || typeParam === "track" ? typeParam : pathType) as "track" | "artist";

  const [showArtists, setShowArtists] = useState(false);
  const {shuffle, includeOriginal, depth, newReleasesOnly, decade, undergroundOnly, hideSaved} = useSettings();
  const {isConnected} = useSpotifyAuth();
  const {getSavedTracks} = useSpotifyActions();
  const {userId, isAnonymous} = useUserIdentity();
  const {queueSignal} = useSignals();

  // ── Hide saved tracks ──────────────────────────────────────────────────────
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!hideSaved || !isConnected) { setSavedIds(new Set()); return; }
    let cancelled = false;
    async function load() {
      const ids = new Set<string>();
      for (let offset = 0; offset < 200; offset += 50) {
        const data = await getSavedTracks(50, offset);
        data.items.forEach((i) => ids.add(i.track.id));
        if (!data.next) break;
      }
      if (!cancelled) setSavedIds(ids);
    }
    load().catch(() => {});
    return () => { cancelled = true; };
  }, [isConnected, hideSaved]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── SSE ────────────────────────────────────────────────────────────────────
  const {tracks, artists, artist, artistEnriching, loading, hasMore, error, retry, loadMore} = useRecommendations({
    type, query, shuffle, includeOriginal, depth, newReleasesOnly, decade, undergroundOnly,
    userId: isAnonymous ? undefined : userId,
  });

  // ── Session re-ranking (todo 14) ───────────────────────────────────────────
  const [sessionBoosts, setSessionBoosts] = useState<Record<string, number>>({});

  // Reset boosts when query changes
  useEffect(() => {
    setSessionBoosts({});
    setBackendBoostScores({});
  }, [query, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFeedback = useCallback((artist: string, liked: boolean) => {
    setSessionBoosts((prev) => ({
      ...prev,
      [artist]: (prev[artist] ?? 0) + (liked ? 1 : -1),
    }));
    queueSignal({artist, action: liked ? "like" : "dislike"});
  }, [queueSignal]);

  // ── Backend boost re-ranking (todo 13) ────────────────────────────────────
  const [backendBoostScores, setBackendBoostScores] = useState<Record<string, number>>({});

  useEffect(() => {
    if (loading || isAnonymous || tracks.length === 0) return;
    const artistList = [...new Set(tracks.map((t) => t.artist).filter(Boolean))];
    if (!artistList.length) return;
    const qs = new URLSearchParams({user_id: userId, artists: artistList.join(",")});
    fetch(`${BACKEND_URL}/user/boost?${qs}`)
      .then((r) => r.json())
      .then((data) => setBackendBoostScores(data.scores || {}))
      .catch(() => {});
  }, [loading, userId, isAnonymous]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Combined track list ────────────────────────────────────────────────────
  const displayedTracks = useMemo(() => {
    if (!hideSaved || !isConnected || savedIds.size === 0) return tracks;
    return tracks.filter((t) => {
      const id = extractSpotifyId(t.spotify_url);
      return !id || !savedIds.has(id);
    });
  }, [tracks, hideSaved, isConnected, savedIds]);

  const rankedTracks = useMemo(() => {
    const hasSession = Object.values(sessionBoosts).some((v) => v !== 0);
    const hasBackend = Object.keys(backendBoostScores).length > 0;
    if (!hasSession && !hasBackend) return displayedTracks;
    return [...displayedTracks].sort((a, b) => {
      // Session feedback (100×) dominates backend co-occurrence boost (0–1)
      const sa = (sessionBoosts[a.artist] ?? 0) * 100 + (backendBoostScores[a.artist] ?? 0);
      const sb = (sessionBoosts[b.artist] ?? 0) * 100 + (backendBoostScores[b.artist] ?? 0);
      return sb - sa;
    });
  }, [displayedTracks, sessionBoosts, backendBoostScores]);

  const icon = type === "artist" ? "🎸" : "🎵";
  const done = !loading && !hasMore && tracks.length > 0;

  return (
    <PageWrapper>
      <div className="mb-6">
        <h1 className="text-lg sm:text-2xl font-bold text-green-400 leading-snug break-words">
          <span className="block sm:inline">{icon} Recommendations for:</span>{" "}
          <span className="block sm:inline text-white break-all sm:break-words">{query}</span>
        </h1>
      </div>

      {artist && <ArtistHeader artist={artist} enriching={artistEnriching} />}
      <TabsHeader active={showArtists} onSwitch={setShowArtists} />

      {showArtists ? (
        artists.length > 0 ? (
          <div className="grid gap-4">
            {artists.map((a) => <ArtistCard key={a.name} artist={a} />)}
          </div>
        ) : (
          <div className="flex flex-col items-center py-16 gap-2 text-gray-600">
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                <p className="text-sm mt-2">Loading similar artists…</p>
              </>
            ) : (
              <p className="text-sm">No similar artists found.</p>
            )}
          </div>
        )
      ) : (
        <div className="grid gap-4">
          {rankedTracks.map((t) => (
            <TrackCard
              key={`${t.title}|${t.artist}`}
              track={t}
              onFeedback={handleFeedback}
            />
          ))}
        </div>
      )}

      {loading && <Loader />}

      {error && !loading && (
        <div className="flex flex-col items-center py-12 gap-3">
          <p className="text-sm text-gray-400">{error}</p>
          <button onClick={retry} className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm text-gray-300 hover:text-white hover:bg-white/[0.10] transition-all">
            Retry
          </button>
        </div>
      )}

      {!loading && !error && hasMore && tracks.length > 0 && (
        <div className="flex justify-center py-6">
          <button onClick={loadMore} className="px-6 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm text-gray-300 hover:text-white hover:bg-white/[0.10] transition-all">
            Load more
          </button>
        </div>
      )}

      {done && <p className="text-center text-xs text-gray-700 py-6">— end of results —</p>}
    </PageWrapper>
  );
}

export function Recommendations() {
  return (
    <ErrorBoundary>
      <RecommendationsInner />
    </ErrorBoundary>
  );
}

export default Recommendations;
