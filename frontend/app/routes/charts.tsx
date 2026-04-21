import type {Route} from "./+types/charts";
import {useState, useEffect, useRef} from "react";
import PageWrapper from "~/components/ui/PageWrapper";
import TrackCard from "~/components/track/TrackCard";
import type {Track} from "~/types";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Charts & Top Lists | Music Space"},
    {name: "description", content: "Explore global top tracks, genre charts, and country charts powered by Last.fm scrobble data."},
  ];
}

const GENRES = [
  "rock", "pop", "electronic", "hip-hop", "jazz", "classical",
  "metal", "r&b", "indie", "punk", "alternative", "folk",
  "reggae", "blues", "soul", "ambient", "country", "dance",
];

const COUNTRIES = [
  {code: "us", label: "🇺🇸 USA"},
  {code: "gb", label: "🇬🇧 UK"},
  {code: "de", label: "🇩🇪 Germany"},
  {code: "fr", label: "🇫🇷 France"},
  {code: "jp", label: "🇯🇵 Japan"},
  {code: "kr", label: "🇰🇷 S. Korea"},
  {code: "br", label: "🇧🇷 Brazil"},
  {code: "mx", label: "🇲🇽 Mexico"},
  {code: "ar", label: "🇦🇷 Argentina"},
  {code: "ca", label: "🇨🇦 Canada"},
  {code: "au", label: "🇦🇺 Australia"},
  {code: "nl", label: "🇳🇱 Netherlands"},
  {code: "se", label: "🇸🇪 Sweden"},
  {code: "no", label: "🇳🇴 Norway"},
  {code: "es", label: "🇪🇸 Spain"},
  {code: "it", label: "🇮🇹 Italy"},
  {code: "pl", label: "🇵🇱 Poland"},
  {code: "ua", label: "🇺🇦 Ukraine"},
  {code: "ru", label: "🇷🇺 Russia"},
  {code: "tr", label: "🇹🇷 Turkey"},
  {code: "in", label: "🇮🇳 India"},
  {code: "ng", label: "🇳🇬 Nigeria"},
];

type Tab = "top" | "genre" | "country";

const backendUrl = ((import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000").replace(/\/$/, "");

export default function Charts() {
  const [tab, setTab] = useState<Tab>("top");
  const [genre, setGenre] = useState("rock");
  const [country, setCountry] = useState("us");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const sourceRef = useRef<EventSource | null>(null);

  const buildUrl = (t: Tab, g: string, c: string) => {
    const params = new URLSearchParams({type: t, limit: "20"});
    if (t === "genre") params.set("value", g);
    if (t === "country") params.set("value", c);
    return `${backendUrl}/charts?${params}`;
  };

  useEffect(() => {
    sourceRef.current?.close();
    setTracks([]);
    setLoading(true);
    setError(false);

    const source = new EventSource(buildUrl(tab, genre, country));
    sourceRef.current = source;

    source.onmessage = (event) => {
      if (event.data === "[DONE]") { source.close(); setLoading(false); return; }
      try {
        const data = JSON.parse(event.data);
        if (data.track) setTracks((prev) => [...prev, data.track]);
      } catch {}
    };

    source.onerror = () => { source.close(); setLoading(false); setError(true); };

    return () => source.close();
  }, [tab, genre, country, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabBtn = (t: Tab, label: string) => (
    <button
      key={t}
      onClick={() => setTab(t)}
      className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
        tab === t
          ? "bg-green-500/10 border-green-500/30 text-green-400"
          : "border-white/[0.08] text-gray-500 hover:text-gray-300 hover:border-white/20"
      }`}
    >
      {label}
    </button>
  );

  const chipBtn = (active: boolean, label: string, onClick: () => void) => (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
        active
          ? "bg-green-500/10 border-green-500/30 text-green-400"
          : "border-white/[0.06] text-gray-500 hover:text-gray-300"
      }`}
    >
      {label}
    </button>
  );

  return (
    <PageWrapper>
      <div className="mb-6">
        <h1 className="text-lg sm:text-2xl font-bold text-white">
          Charts &amp; <span className="text-green-400">Top Lists</span>
        </h1>
        <p className="text-xs text-gray-500 mt-1">Powered by Last.fm · with Spotify, Deezer &amp; Discogs metadata</p>
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {tabBtn("top", "Global Top")}
        {tabBtn("genre", "By Genre")}
        {tabBtn("country", "By Country")}
      </div>

      {tab === "genre" && (
        <div className="flex flex-wrap gap-2 mb-5">
          {GENRES.map((g) => chipBtn(genre === g, g, () => setGenre(g)))}
        </div>
      )}

      {tab === "country" && (
        <div className="flex flex-wrap gap-2 mb-5">
          {COUNTRIES.map(({code, label}) => chipBtn(country === code, label, () => setCountry(code)))}
        </div>
      )}

      <div className="grid gap-4">
        {tracks.map((track, i) => (
          <div key={`${track.title}|${track.artist}`} className="flex gap-3 items-start">
            <span className="text-xs font-mono text-gray-600 w-5 text-right flex-shrink-0 mt-6">
              {track.rank ?? i + 1}
            </span>
            <div className="flex-1 min-w-0">
              <TrackCard track={track} />
            </div>
          </div>
        ))}
      </div>

      {loading && tracks.length === 0 && (
        <div className="flex flex-col gap-4">
          {Array.from({length: 8}).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-white/[0.03] border border-white/[0.05] animate-pulse" />
          ))}
        </div>
      )}

      {loading && tracks.length > 0 && (
        <div className="flex items-center justify-center gap-3 py-4">
          <div className="w-32 h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-green-500/60 rounded-full transition-all duration-300"
              style={{width: `${(tracks.length / 20) * 100}%`}}
            />
          </div>
          <span className="text-xs font-mono text-gray-600 tabular-nums">
            {tracks.length} <span className="text-gray-700">/ 20</span>
          </span>
        </div>
      )}

      {!loading && error && tracks.length === 0 && (
        <div className="flex flex-col items-center py-12 gap-3">
          <p className="text-sm text-gray-400">Could not load charts. Check your connection and try again.</p>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm text-gray-300 hover:text-white hover:bg-white/[0.10] transition-all"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && tracks.length === 0 && (
        <p className="text-center text-sm text-gray-600 py-10">No tracks found.</p>
      )}
    </PageWrapper>
  );
}
