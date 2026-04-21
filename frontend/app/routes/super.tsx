import type {Route} from "./+types/home";
import {useSearchParams} from "react-router-dom";
import useSuperRecommendations from "~/hooks/useSuperRecommendations";
import TrackCard from "~/components/track/TrackCard";
import Loader from "~/components/ui/Loader";
import PageWrapper from "~/components/ui/PageWrapper";
import ErrorBoundary from "~/components/ui/ErrorBoundary";
import {useSettings} from "~/context/SettingsContext";

export function meta({location}: Route.MetaArgs) {
  const params = new URLSearchParams(location.search);
  const q1 = params.get("q1") || "";
  const q2 = params.get("q2") || "";
  const title = q1 && q2 ? `${q1} × ${q2} — Super Mix | Music Space` : "Super Mix | Music Space";
  const description = q1 && q2
    ? `Discover music that blends ${q1} and ${q2} — a multi-seed recommendation mix from Music Space.`
    : "Blend two artists or tracks into a unique cross-recommendation mix.";
  return [
    {title},
    {name: "description", content: description},
    {property: "og:title", content: title},
    {property: "og:description", content: description},
  ];
}

function SuperRecommendationsInner() {
  const [params] = useSearchParams();
  const q1 = params.get("q1") || "";
  const q2 = params.get("q2") || "";
  const type = (params.get("type") === "track" ? "track" : "artist") as "track" | "artist";

  const {shuffle, includeOriginal, newReleasesOnly, decade} = useSettings();

  const {tracks, overlapArtists, seeds, loading, error, retry} = useSuperRecommendations({
    q1, q2, type, shuffle, includeOriginal, newReleasesOnly, decade,
  });

  const resolvedName1 = seeds[0]?.name || q1;
  const resolvedName2 = seeds[1]?.name || q2;

  return (
    <PageWrapper>
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-green-400/60 uppercase tracking-widest">Super Mix</span>
        </div>
        <h1 className="text-lg sm:text-2xl font-bold text-white leading-snug break-words">
          <span className="text-green-400">{resolvedName1}</span>
          <span className="mx-2 text-gray-600">×</span>
          <span className="text-green-400">{resolvedName2}</span>
        </h1>
      </div>

      {overlapArtists.length > 0 && (
        <div className="mb-5">
          <p className="text-xs text-gray-500 mb-2 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
            {overlapArtists.length} artist{overlapArtists.length !== 1 ? "s" : ""} recommended by both seeds
          </p>
          <div className="flex flex-wrap gap-1.5">
            {overlapArtists.slice(0, 12).map((a) => (
              <span key={a.name} className="px-2.5 py-0.5 rounded-full text-xs bg-green-500/10 border border-green-500/20 text-green-400">
                {a.name}
              </span>
            ))}
            {overlapArtists.length > 12 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs bg-white/[0.03] border border-white/[0.06] text-gray-500">
                +{overlapArtists.length - 12} more
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4">
        {tracks.map((t) => (
          <TrackCard key={`${t.title}|${t.artist}`} track={t} />
        ))}
      </div>

      {loading && <Loader />}

      {error && !loading && (
        <div className="flex flex-col items-center py-12 gap-3">
          <p className="text-sm text-gray-400">{error}</p>
          <button onClick={retry} className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm text-gray-300 hover:text-white hover:bg-white/[0.10] transition-all">
            Retry
          </button>
        </div>
      )}

      {!loading && !error && tracks.length === 0 && seeds.length > 0 && (
        <p className="text-center text-sm text-gray-600 py-12">No tracks found for this combination.</p>
      )}

      {!loading && tracks.length > 0 && (
        <p className="text-center text-xs text-gray-700 py-6">— end of results —</p>
      )}
    </PageWrapper>
  );
}

export default function SuperRecommendations() {
  return (
    <ErrorBoundary>
      <SuperRecommendationsInner />
    </ErrorBoundary>
  );
}
