import type {Route} from "./+types/home";
import {useState, useEffect} from "react";
import {useNavigate} from "react-router-dom";
import {DiagonalNotesBackground} from "~/components/background/DiagonalNotesBg";
import {SearchInput} from "~/components/ui/SearchInput";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {type RecentlyPlayedItem} from "~/hooks/useSpotifyActions";
import SpotifyPickerModal, {type PickerItem} from "~/components/ui/SpotifyPickerModal";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Music Space — Discover Music You'll Love"},
    {name: "description", content: "Get real-time music recommendations powered by Spotify, Deezer, and Last.fm. Search by track or artist and discover music tailored to your taste."},
    {property: "og:title", content: "Music Space — Discover Music You'll Love"},
    {property: "og:description", content: "Real-time music recommendations powered by Spotify, Deezer, and Last.fm."},
    {property: "og:type", content: "website"},
    {property: "og:image", content: `${import.meta.env.VITE_SITE_URL ?? ""}/api/og-image.png`},
    {name: "twitter:title", content: "Music Space — Discover Music You'll Love"},
    {name: "twitter:description", content: "Real-time music recommendations powered by Spotify, Deezer, and Last.fm."},
  ];
}

type Tab = "track" | "artist" | "mix";

const SEED_MODES: {id: "track" | "artist"; icon: string; label: string}[] = [
  {id: "track", icon: "🎵", label: "Tracks"},
  {id: "artist", icon: "🎸", label: "Artists"},
];

export function HomePage() {
  const [tab, setTab] = useState<Tab>("track");
  const [query, setQuery] = useState<{title: string; artist?: string}>({title: ""});
  const [mixType, setMixType] = useState<"track" | "artist">("artist");
  const [seed1, setSeed1] = useState<{title: string}>({title: ""});
  const [seed2, setSeed2] = useState<{title: string}>({title: ""});
  const [recentItems, setRecentItems] = useState<RecentlyPlayedItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState<"artists" | "tracks" | null>(null);
  const [pickerItems, setPickerItems] = useState<PickerItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const navigate = useNavigate();
  const {isConnected} = useSpotifyAuth();
  const {getTopArtists, getTopTracks, getRecentlyPlayed} = useSpotifyActions();

  // Load recently played on connect
  useEffect(() => {
    if (!isConnected) { setRecentItems([]); return; }
    getRecentlyPlayed(8)
      .then((items) => {
        // Deduplicate by track id
        const seen = new Set<string>();
        setRecentItems(items.filter((i) => !seen.has(i.track.id) && seen.add(i.track.id) as unknown as boolean));
      })
      .catch(() => {});
  }, [isConnected]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => {
    if (tab === "mix") {
      if (!seed1.title.trim() || !seed2.title.trim()) return;
      navigate(`/super?q1=${encodeURIComponent(seed1.title)}&q2=${encodeURIComponent(seed2.title)}&type=${mixType}`);
    } else {
      if (!query.title.trim()) return;
      navigate(`/recommendations?q=${encodeURIComponent(query.title)}&type=${tab}`);
    }
  };

  const openArtistPicker = async () => {
    setPickerOpen("artists");
    setPickerItems([]);
    setPickerLoading(true);
    try {
      const artists = await getTopArtists(10);
      setPickerItems(artists.map((a) => ({
        id: a.id,
        name: a.name,
        image: a.images[0]?.url,
        subtitle: a.genres.slice(0, 2).join(", ") || undefined,
        q: a.name,
        qType: "artist" as const,
      })));
    } catch {} finally {
      setPickerLoading(false);
    }
  };

  const openTrackPicker = async () => {
    setPickerOpen("tracks");
    setPickerItems([]);
    setPickerLoading(true);
    try {
      const tracks = await getTopTracks(10);
      setPickerItems(tracks.map((t) => ({
        id: t.id,
        name: t.name,
        image: t.album.images[0]?.url,
        subtitle: t.artists.map((a) => a.name).join(", "),
        q: `${t.name} - ${t.artists[0]?.name}`,
        qType: "track" as const,
      })));
    } catch {} finally {
      setPickerLoading(false);
    }
  };

  const handlePickerSelect = (item: PickerItem) => {
    navigate(`/recommendations?q=${encodeURIComponent(item.q)}&type=${item.qType}`);
  };

  const hint =
    tab === "track"
      ? 'Try "Bohemian Rhapsody - Queen" or just the song name'
      : tab === "artist"
        ? 'Try "Radiohead", "Daft Punk" or any artist name'
        : mixType === "artist"
          ? 'Enter two artists to blend — e.g. "Radiohead" + "Portishead"'
          : 'Enter two tracks to blend — e.g. "Creep - Radiohead" + "Glory Box - Portishead"';

  const canSearch = tab === "mix" ? seed1.title.trim() && seed2.title.trim() : query.title.trim();

  return (
    <div className="relative min-h-screen bg-black text-white flex flex-col items-center justify-center px-4 overflow-hidden">
      <div className="absolute inset-0">
        <DiagonalNotesBackground />
      </div>

      <div className="relative z-10 w-full max-w-md flex flex-col items-center">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-3xl">🎧</span>
          <h1 className="text-4xl sm:text-5xl font-bold text-green-400 tracking-tight">Music Space</h1>
        </div>
        <p className="text-gray-500 text-sm text-center mb-10">
          Powered by Spotify · Deezer · Last.fm
        </p>

        <div className="flex w-full bg-white/[0.03] border border-white/[0.08] rounded-xl p-1 gap-1 mb-4 backdrop-blur-sm">
          {(["track", "artist", "mix"] as Tab[]).map((t) => {
            const icons: Record<Tab, string> = {track: "🎵", artist: "🎸", mix: "⚡"};
            const labels: Record<Tab, string> = {track: "By Track", artist: "By Artist", mix: "Super Mix"};
            return (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setQuery({title: ""});
                  setSeed1({title: ""});
                  setSeed2({title: ""});
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  tab === t
                    ? t === "mix"
                      ? "bg-purple-500/15 text-purple-400 border border-purple-500/30 shadow-sm"
                      : "bg-green-500/15 text-green-400 border border-green-500/30 shadow-sm"
                    : "text-gray-500 hover:text-gray-300 border border-transparent"
                }`}
              >
                <span>{icons[t]}</span>
                <span>{labels[t]}</span>
              </button>
            );
          })}
        </div>

        {tab === "mix" ? (
          <>
            <div className="flex w-full bg-white/[0.03] border border-white/[0.08] rounded-xl p-0.5 gap-0.5 mb-3">
              {SEED_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setMixType(m.id);
                    setSeed1({title: ""});
                    setSeed2({title: ""});
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    mixType === m.id
                      ? "bg-purple-500/10 text-purple-400 border border-purple-500/20"
                      : "text-gray-600 hover:text-gray-400"
                  }`}
                >
                  <span>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 w-full mb-2">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-purple-400/60 uppercase tracking-widest pointer-events-none z-10 hidden sm:block">
                  1
                </span>
                <SearchInput
                  value={seed1}
                  onChange={setSeed1}
                  mode={mixType}
                  onEnter={handleSearch}
                  placeholder={mixType === "artist" ? "First artist…" : "First track…"}
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-gray-800" />
                <span className="text-xs text-gray-600">×</span>
                <div className="flex-1 h-px bg-gray-800" />
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-purple-400/60 uppercase tracking-widest pointer-events-none z-10 hidden sm:block">
                  2
                </span>
                <SearchInput
                  value={seed2}
                  onChange={setSeed2}
                  mode={mixType}
                  onEnter={handleSearch}
                  placeholder={mixType === "artist" ? "Second artist…" : "Second track…"}
                />
              </div>
            </div>

            <button
              onClick={handleSearch}
              disabled={!canSearch}
              className="w-full px-6 py-3 bg-purple-600 text-white font-bold rounded-xl hover:bg-purple-500 active:scale-95 transition-all duration-150 disabled:opacity-35 disabled:cursor-not-allowed text-sm"
            >
              Mix
            </button>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2 w-full">
              <SearchInput
                value={query}
                onChange={setQuery}
                mode={tab}
                onEnter={handleSearch}
              />
              <button
                onClick={handleSearch}
                disabled={!canSearch}
                className="w-full px-6 py-3 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 active:scale-95 transition-all duration-150 disabled:opacity-35 disabled:cursor-not-allowed text-sm"
              >
                Discover
              </button>
            </div>
          </>
        )}

        <p className="mt-3 text-xs text-gray-600 text-center">{hint}</p>

        {/* ── Spotify personalization ── */}
        {isConnected && (
          <div className="mt-6 w-full">
            {/* Recently played */}
            {recentItems.length > 0 && (
              <div className="mb-4">
                <p className="text-[11px] text-gray-600 uppercase tracking-widest mb-2">Jump back in</p>
                <div
                  className="flex gap-2 overflow-x-auto pb-1"
                  style={{scrollbarWidth: "none"}}
                >
                  {recentItems.map((item, i) => {
                    const cover = item.track.album.images.at(-1)?.url;
                    return (
                      <button
                        key={`${item.track.id}-${i}`}
                        onClick={() =>
                          navigate(
                            `/recommendations?q=${encodeURIComponent(`${item.track.name} - ${item.track.artists[0]?.name}`)}&type=track`
                          )
                        }
                        className="flex-shrink-0 flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] hover:bg-white/[0.08] hover:border-green-500/20 transition-colors text-left"
                      >
                        {cover ? (
                          <img src={cover} alt="" className="w-7 h-7 rounded-lg object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-7 h-7 rounded-lg bg-white/[0.06] flex-shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] text-white truncate max-w-[90px] leading-tight font-medium">
                            {item.track.name}
                          </p>
                          <p className="text-[10px] text-gray-500 truncate max-w-[90px]">
                            {item.track.artists[0]?.name}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Discover from taste */}
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={openArtistPicker}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-green-500/25 bg-green-500/[0.07] hover:bg-green-500/[0.14] text-green-400 text-xs font-medium transition-all"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 flex-shrink-0">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
                My top artists
              </button>
              <button
                onClick={openTrackPicker}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-green-500/25 bg-green-500/[0.07] hover:bg-green-500/[0.14] text-green-400 text-xs font-medium transition-all"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5 flex-shrink-0">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                My top tracks
              </button>
            </div>
          </div>
        )}

        <SpotifyPickerModal
          isOpen={pickerOpen === "artists"}
          onClose={() => setPickerOpen(null)}
          title="Pick an artist"
          items={pickerItems}
          loading={pickerLoading}
          layout="grid"
          onSelect={handlePickerSelect}
        />
        <SpotifyPickerModal
          isOpen={pickerOpen === "tracks"}
          onClose={() => setPickerOpen(null)}
          title="Pick a track"
          items={pickerItems}
          loading={pickerLoading}
          layout="list"
          onSelect={handlePickerSelect}
        />
      </div>
    </div>
  );
}

export default function Home() {
  return <HomePage />;
}
