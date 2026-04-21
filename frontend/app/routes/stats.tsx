import {useState, useEffect} from "react";
import {useNavigate} from "react-router-dom";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {type SpotifyArtist, type SpotifyTrack, type TimeRange} from "~/hooks/useSpotifyActions";
import AudioPreview from "~/components/ui/AudioPreview";
import PlaylistPicker from "~/components/ui/PlaylistPicker";
import {extractSpotifyId} from "~/hooks/useSpotifyActions";

export function meta() {
  return [{title: "Your Stats — Music Space"}];
}

const TIME_RANGES: {id: TimeRange; label: string; short: string}[] = [
  {id: "short_term",  label: "Last 4 weeks",  short: "4 weeks"},
  {id: "medium_term", label: "Last 6 months",  short: "6 months"},
  {id: "long_term",   label: "All time",       short: "All time"},
];

function getTopGenres(artists: SpotifyArtist[]): {genre: string; count: number}[] {
  const counts = new Map<string, number>();
  for (const artist of artists) {
    for (const genre of artist.genres) {
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([genre, count]) => ({genre, count}))
    .sort((a, b) => b.count - a.count)
    .slice(0, 24);
}

function genreSize(count: number, max: number): string {
  const ratio = max > 1 ? count / max : 1;
  if (ratio >= 0.8) return "text-base font-bold text-green-400";
  if (ratio >= 0.5) return "text-sm font-semibold text-white";
  if (ratio >= 0.3) return "text-sm text-gray-300";
  return "text-xs text-gray-500";
}

function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ─── Track row ────────────────────────────────────────────────────────────────

function StatTrackRow({track, index}: {track: SpotifyTrack; index: number}) {
  const navigate = useNavigate();
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const cover = track.album.images[0]?.url;
  const spotifyId = extractSpotifyId(track.external_urls.spotify);

  return (
    <>
      <div className="group flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors">
        <span className="w-5 text-center text-xs text-gray-600 flex-shrink-0 tabular-nums">{index + 1}</span>
        {cover ? (
          <img src={cover} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-white/[0.06]" />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.06] flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-700">
              <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
            </svg>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white font-medium truncate">{track.name}</p>
          <p className="text-xs text-gray-500 truncate">{track.artists.map(a => a.name).join(", ")}</p>
        </div>
        {track.preview_url && (
          <div className="hidden sm:block w-28 flex-shrink-0">
            <AudioPreview src={track.preview_url} />
          </div>
        )}
        <span className="hidden sm:block text-xs text-gray-600 w-8 text-right flex-shrink-0">
          {fmtMs(track.duration_ms)}
        </span>
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
          {spotifyId && (
            <button
              onClick={() => setPlaylistOpen(true)}
              title="Add to playlist"
              className="p-1.5 text-gray-600 hover:text-green-400 transition-colors"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </button>
          )}
          <button
            onClick={() => navigate(`/recommendations?q=${encodeURIComponent(`${track.name} - ${track.artists[0]?.name}`)}&type=track`)}
            title="More like this"
            className="p-1.5 text-gray-600 hover:text-green-400 transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
      {spotifyId && (
        <PlaylistPicker
          isOpen={playlistOpen}
          onClose={() => setPlaylistOpen(false)}
          trackId={spotifyId}
          trackName={`${track.name} — ${track.artists[0]?.name}`}
        />
      )}
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Stats() {
  const {isConnected, login} = useSpotifyAuth();
  const {getTopArtists, getTopTracks} = useSpotifyActions();
  const navigate = useNavigate();

  const [timeRange, setTimeRange] = useState<TimeRange>("medium_term");
  const [artists, setArtists] = useState<SpotifyArtist[]>([]);
  const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isConnected) return;
    setLoading(true);
    setArtists([]);
    setTracks([]);
    Promise.all([getTopArtists(20, timeRange), getTopTracks(20, timeRange)])
      .then(([a, t]) => { setArtists(a); setTracks(t); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isConnected, timeRange]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 p-4">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-12 h-12 text-gray-700">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
        <p className="text-white font-semibold">Connect Spotify to see your stats</p>
        <button
          onClick={login}
          className="px-5 py-2.5 rounded-xl bg-green-500 text-black font-bold text-sm hover:bg-green-400 transition-colors"
        >
          Connect Spotify
        </button>
      </div>
    );
  }

  const genres = getTopGenres(artists);
  const maxGenreCount = genres[0]?.count ?? 1;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Your Music Stats</h1>
          <p className="text-gray-500 text-sm mt-1">Based on your Spotify listening history</p>
        </div>

        {/* Time range selector */}
        <div className="flex bg-white/[0.03] border border-white/[0.08] rounded-xl p-1 gap-1 mb-8 w-fit">
          {TIME_RANGES.map(({id, label, short}) => (
            <button
              key={id}
              onClick={() => setTimeRange(id)}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                timeRange === id
                  ? "bg-green-500/15 text-green-400 border border-green-500/30"
                  : "text-gray-500 hover:text-gray-300 border border-transparent"
              }`}
            >
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-24">
            <div className="w-8 h-8 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            {/* Top Genres */}
            {genres.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">Top Genres</h2>
                <div className="flex flex-wrap gap-2">
                  {genres.map(({genre, count}) => (
                    <button
                      key={genre}
                      onClick={() => navigate(`/recommendations?q=${encodeURIComponent(genre)}&type=artist`)}
                      className={`px-3 py-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] hover:border-green-500/25 transition-all capitalize ${genreSize(count, maxGenreCount)}`}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Top Artists */}
            {artists.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">Top Artists</h2>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {artists.slice(0, 10).map((artist, i) => {
                    const img = artist.images[0]?.url;
                    return (
                      <button
                        key={artist.id}
                        onClick={() => navigate(`/recommendations?q=${encodeURIComponent(artist.name)}&type=artist`)}
                        className="group flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white/[0.05] active:scale-95 transition-all text-center"
                      >
                        <div className="relative w-full">
                          {img ? (
                            <img src={img} alt={artist.name} className="w-full aspect-square rounded-xl object-cover border border-white/[0.06] group-hover:border-green-500/30 transition-colors" />
                          ) : (
                            <div className="w-full aspect-square rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center">
                              <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-gray-700">
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                              </svg>
                            </div>
                          )}
                          <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center text-[10px] font-bold text-white">
                            {i + 1}
                          </span>
                        </div>
                        <p className="text-xs text-white font-medium truncate w-full group-hover:text-green-400 transition-colors">
                          {artist.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Top Tracks */}
            {tracks.length > 0 && (
              <section>
                <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-3">Top Tracks</h2>
                <div className="flex flex-col gap-0.5">
                  {tracks.map((track, i) => (
                    <StatTrackRow key={track.id} track={track} index={i} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
