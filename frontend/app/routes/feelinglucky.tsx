import type {Route} from "./+types/feelinglucky";
import {useEffect, useRef, useState} from "react";
import TrackCard from "~/components/track/TrackCard";
import Loader from "~/components/ui/Loader";
import PageWrapper from "~/components/ui/PageWrapper";
import type {Track} from "~/types";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Feeling Lucky | Music Space"},
    {name: "description", content: "Let Music Space surprise you. Get a random music recommendation from our curated pool of tracks."},
    {property: "og:title", content: "Feeling Lucky | Music Space"},
    {property: "og:description", content: "Discover something new — get a random music recommendation powered by Spotify, Deezer, and Last.fm."},
  ];
}

const MOODS = [
  {id: "happy",     label: "😄 Happy",      color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40 hover:bg-yellow-500/35"},
  {id: "sad",       label: "😢 Sad",         color: "bg-blue-500/20   text-blue-300   border-blue-500/40   hover:bg-blue-500/35"},
  {id: "chill",     label: "😌 Chill",       color: "bg-teal-500/20   text-teal-300   border-teal-500/40   hover:bg-teal-500/35"},
  {id: "energetic", label: "⚡ Energetic",   color: "bg-orange-500/20 text-orange-300 border-orange-500/40 hover:bg-orange-500/35"},
  {id: "romantic",  label: "💖 Romantic",    color: "bg-pink-500/20   text-pink-300   border-pink-500/40   hover:bg-pink-500/35"},
  {id: "dark",      label: "🌑 Dark",        color: "bg-gray-600/30   text-gray-300   border-gray-500/40   hover:bg-gray-600/50"},
  {id: "party",     label: "🎉 Party",       color: "bg-purple-500/20 text-purple-300 border-purple-500/40 hover:bg-purple-500/35"},
  {id: "focus",     label: "🎯 Focus",       color: "bg-cyan-500/20   text-cyan-300   border-cyan-500/40   hover:bg-cyan-500/35"},
  {id: "nostalgic", label: "🕰️ Nostalgic",  color: "bg-amber-500/20  text-amber-300  border-amber-500/40  hover:bg-amber-500/35"},
  {id: "angry",     label: "😤 Angry",       color: "bg-red-500/20    text-red-300    border-red-500/40    hover:bg-red-500/35"},
] as const;

type MoodId = typeof MOODS[number]["id"];

const GENRES = [
  "pop", "rock", "hip-hop", "electronic", "jazz", "classical",
  "r-n-b", "indie", "metal", "country", "folk", "blues", "reggae",
  "soul", "punk", "ambient", "dance", "alternative", "latin", "funk",
];

const LANGUAGES = [
  {id: "english",    label: "🇺🇸 English"},
  {id: "french",     label: "🇫🇷 French"},
  {id: "spanish",    label: "🇪🇸 Spanish"},
  {id: "german",     label: "🇩🇪 German"},
  {id: "japanese",   label: "🇯🇵 Japanese"},
  {id: "korean",     label: "🇰🇷 Korean"},
  {id: "portuguese", label: "🇧🇷 Portuguese"},
  {id: "italian",    label: "🇮🇹 Italian"},
  {id: "russian",    label: "🇷🇺 Russian"},
  {id: "arabic",     label: "🇸🇦 Arabic"},
  {id: "dutch",      label: "🇳🇱 Dutch"},
  {id: "swedish",    label: "🇸🇪 Swedish"},
  {id: "turkish",    label: "🇹🇷 Turkish"},
  {id: "polish",     label: "🇵🇱 Polish"},
  {id: "hindi",      label: "🇮🇳 Hindi"},
  {id: "chinese",    label: "🇨🇳 Chinese"},
  {id: "ukrainian",  label: "🇺🇦 Ukrainian"},
  {id: "greek",      label: "🇬🇷 Greek"},
  {id: "czech",      label: "🇨🇿 Czech"},
  {id: "romanian",   label: "🇷🇴 Romanian"},
];

export default function FeelingLucky() {
  const env = (import.meta as any).env || {};
  const backendUrl = env.VITE_BACKEND_URL || "http://localhost:8000";

  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [mood, setMood] = useState<MoodId | null>(null);
  const [genre, setGenre] = useState<string>("");
  const [language, setLanguage] = useState<string>("");
  const [showFilters, setShowFilters] = useState(false);

  const sourceRef = useRef<EventSource | null>(null);

  const stopStream = (isError = false) => {
    sourceRef.current?.close();
    sourceRef.current = null;
    setLoading(false);
    if (isError) setError(true);
  };

  const fetchLucky = () => {
    stopStream();
    setTracks([]);
    setLoading(true);
    setError(false);

    const params = new URLSearchParams({limit: "10"});
    if (mood) params.set("mood", mood);
    if (genre) params.set("genre", genre);
    if (language) params.set("language", language);

    const url = `${backendUrl.replace(/\/$/, "")}/feeling-lucky?${params}`;
    const src = new EventSource(url);
    sourceRef.current = src;

    src.onmessage = (event) => {
      if (event.data === "[DONE]") { stopStream(); return; }
      try {
        const parsed = JSON.parse(event.data);
        if (parsed?.track) setTracks((prev) => [...prev, parsed.track]);
      } catch {}
    };

    src.onerror = () => stopStream(true);
  };

  useEffect(() => {
    fetchLucky();
    return () => stopStream();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeFilterCount = [mood, genre, language].filter(Boolean).length;

  const selectClass = `
    w-full bg-[#0c0e13] border border-white/[0.08] text-white text-sm rounded-xl px-3 py-2
    focus:outline-none focus:border-green-500/50 transition-colors
    appearance-none cursor-pointer
  `;

  return (
    <PageWrapper>
      <div className="flex items-center justify-between mb-4 gap-3">
        <h1 className="text-lg sm:text-2xl font-bold text-green-400 leading-snug">
          <span className="block sm:inline">🎲 Feeling Lucky</span>
        </h1>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-sm flex items-center gap-1.5 transition-all duration-200 ${
              showFilters
                ? "border-green-500/40 bg-green-500/10 text-green-300"
                : "border-white/[0.08] bg-white/[0.03] text-gray-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            🎛️ Filters
            {activeFilterCount > 0 && (
              <span className="bg-green-500 text-black text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            onClick={fetchLucky}
            disabled={loading}
            className="px-3 py-2 rounded-xl border border-white/[0.08] text-white bg-white/[0.03] transition-all duration-200 hover:bg-white/[0.06] hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="text-green-400">
              {loading ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 border border-green-400 border-t-transparent rounded-full animate-spin" />
                  Rolling…
                </span>
              ) : "🎲 Roll"}
            </span>
          </button>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {mood && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs border border-green-500/30 bg-green-500/10 text-green-300">
              {MOODS.find((m) => m.id === mood)?.label}
              <button onClick={() => setMood(null)} className="ml-1 opacity-60 hover:opacity-100">✕</button>
            </span>
          )}
          {genre && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs border border-blue-500/30 bg-blue-500/10 text-blue-300">
              🎸 {genre}
              <button onClick={() => setGenre("")} className="ml-1 opacity-60 hover:opacity-100">✕</button>
            </span>
          )}
          {language && (
            <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs border border-purple-500/30 bg-purple-500/10 text-purple-300">
              {LANGUAGES.find((l) => l.id === language)?.label}
              <button onClick={() => setLanguage("")} className="ml-1 opacity-60 hover:opacity-100">✕</button>
            </span>
          )}
          <button
            onClick={() => { setMood(null); setGenre(""); setLanguage(""); }}
            className="text-xs text-gray-500 hover:text-gray-300 transition-colors underline self-center"
          >
            Clear all
          </button>
        </div>
      )}

      {showFilters && (
        <div className="mb-6 p-4 bg-[#0c0e13] border border-white/[0.08] rounded-xl space-y-5">
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Mood</p>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMood(mood === m.id ? null : m.id)}
                  className={`px-3 py-1.5 rounded-full text-sm border font-medium transition-all duration-150 ${m.color} ${mood === m.id ? "ring-2 ring-white/30 scale-105" : "opacity-70 hover:opacity-100"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Genre</p>
              <div className="relative">
                <select value={genre} onChange={(e) => setGenre(e.target.value)} className={selectClass}>
                  <option value="">Any genre</option>
                  {GENRES.map((g) => (
                    <option key={g} value={g}>{g.charAt(0).toUpperCase() + g.slice(1).replace("-", " ")}</option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">▼</span>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Language</p>
              <div className="relative">
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={selectClass}>
                  <option value="">Any language</option>
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs">▼</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => { setShowFilters(false); fetchLucky(); }}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-green-500/20 border border-green-500/40 text-green-300 font-medium text-sm hover:bg-green-500/30 transition-all duration-150"
          >
            🎲 Roll with these filters
          </button>
        </div>
      )}

      <div className="grid gap-4">
        {tracks.map((t, i) => (
          <TrackCard key={i} track={{...t, preview_url: t.preview_url ?? undefined}} />
        ))}
      </div>

      {loading && <Loader message="Finding tracks..." />}

      {!loading && error && tracks.length === 0 && (
        <div className="flex flex-col items-center py-12 gap-3">
          <p className="text-sm text-gray-400">Could not load tracks. Check your connection and try again.</p>
          <button
            onClick={fetchLucky}
            className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.08] text-sm text-gray-300 hover:text-white hover:bg-white/[0.10] transition-all"
          >
            Retry
          </button>
        </div>
      )}
    </PageWrapper>
  );
}
