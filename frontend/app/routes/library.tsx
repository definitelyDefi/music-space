import {useState, useEffect} from "react";
import {Link, useNavigate, useSearchParams} from "react-router-dom";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {type SpotifyTrack, type SpotifyPlaylist} from "~/hooks/useSpotifyActions";
import AudioPreview from "~/components/ui/AudioPreview";
import PlaylistPicker from "~/components/ui/PlaylistPicker";

export function meta() {
  return [{title: "My Library — Music Space"}];
}

type Tab = "songs" | "playlists";

function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ─── Liked song row ──────────────────────────────────────────────────────────

function SongRow({
  track,
  removing,
  onRemove,
}: {
  track: SpotifyTrack;
  removing: boolean;
  onRemove: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const cover = track.album.images[0]?.url;

  return (
    <>
      <div
        className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors ${removing ? "opacity-40 pointer-events-none" : ""}`}
      >
        {/* Cover */}
        {cover ? (
          <img
            src={cover}
            alt=""
            className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-white/[0.06]"
          />
        ) : (
          <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.06] flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-700">
              <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
            </svg>
          </div>
        )}

        {/* Title + artist */}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white truncate font-medium leading-tight">{track.name}</p>
          <p className="text-xs text-gray-500 truncate mt-0.5">
            {track.artists.map((a) => a.name).join(", ")}
          </p>
        </div>

        {/* Preview — hidden on mobile */}
        {track.preview_url && (
          <div className="hidden sm:block w-32 flex-shrink-0">
            <AudioPreview src={track.preview_url} />
          </div>
        )}

        {/* Duration */}
        <span className="hidden sm:block text-xs text-gray-600 w-9 text-right flex-shrink-0">
          {fmtMs(track.duration_ms)}
        </span>

        {/* Actions */}
        <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() =>
              navigate(
                `/recommendations?q=${encodeURIComponent(`${track.name} - ${track.artists[0]?.name}`)}&type=track`
              )
            }
            title="More like this"
            className="p-1.5 text-gray-600 hover:text-green-400 transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            onClick={() => setPlaylistOpen(true)}
            title="Add to playlist"
            className="p-1.5 text-gray-600 hover:text-green-400 transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </button>
        </div>

        {/* Heart — always visible, filled green */}
        <button
          onClick={() => onRemove(track.id)}
          title="Remove from Liked Songs"
          className="flex-shrink-0 p-1.5 text-green-400 hover:text-red-400 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </button>
      </div>

      <PlaylistPicker
        isOpen={playlistOpen}
        onClose={() => setPlaylistOpen(false)}
        trackId={track.id}
        trackName={`${track.name} — ${track.artists[0]?.name}`}
      />
    </>
  );
}

// ─── Playlist card ────────────────────────────────────────────────────────────

function PlaylistCard({pl}: {pl: SpotifyPlaylist}) {
  const cover = pl.images[0]?.url;
  return (
    <Link
      to={`/playlist/${pl.id}`}
      className="group flex flex-col bg-[#0c0e13] border border-white/[0.07] rounded-xl overflow-hidden hover:border-green-500/20 hover:shadow-[0_0_20px_rgba(74,222,128,0.05)] transition-all"
    >
      {cover ? (
        <img src={cover} alt={pl.name} className="w-full aspect-square object-cover" />
      ) : (
        <div className="w-full aspect-square bg-white/[0.04] flex items-center justify-center">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10 text-gray-700">
            <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
          </svg>
        </div>
      )}
      <div className="p-3">
        <p className="text-sm text-white font-medium truncate group-hover:text-green-400 transition-colors">
          {pl.name}
        </p>
        <p className="text-xs text-gray-600 mt-0.5">{pl.tracks.total} tracks</p>
      </div>
    </Link>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Library() {
  const {isConnected, login} = useSpotifyAuth();
  const {getSavedTracks, unsaveTrack, getPlaylists, getTopArtists, searchPlaylists} = useSpotifyActions();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "playlists" ? "playlists" : "songs";
  const [tab, setTab] = useState<Tab>(initialTab);

  // Liked songs state
  const [songs, setSongs] = useState<SpotifyTrack[]>([]);
  const [songsTotal, setSongsTotal] = useState(0);
  const [songsLoading, setSongsLoading] = useState(false);
  const [songsOffset, setSongsOffset] = useState(0);
  const [removing, setRemoving] = useState<Set<string>>(new Set());

  // Playlists state
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [similarPlaylists, setSimilarPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [similarLoading, setSimilarLoading] = useState(false);

  const LIMIT = 50;

  useEffect(() => {
    if (!isConnected || tab !== "songs" || songs.length > 0) return;
    setSongsLoading(true);
    getSavedTracks(LIMIT, 0)
      .then((data) => {
        setSongs(data.items.map((i) => i.track));
        setSongsTotal(data.total);
        setSongsOffset(data.items.length);
      })
      .catch(() => {})
      .finally(() => setSongsLoading(false));
  }, [isConnected, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isConnected || tab !== "playlists" || playlists.length > 0) return;
    setPlaylistsLoading(true);
    getPlaylists()
      .then(setPlaylists)
      .catch(() => {})
      .finally(() => setPlaylistsLoading(false));

    if (similarPlaylists.length > 0) return;
    setSimilarLoading(true);
    getTopArtists(3)
      .then((artists) => {
        const genre = artists[0]?.genres?.[0] ?? artists[0]?.name ?? "indie";
        return searchPlaylists(genre, 6);
      })
      .then(setSimilarPlaylists)
      .catch(() => {})
      .finally(() => setSimilarLoading(false));
  }, [isConnected, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMoreSongs = async () => {
    setSongsLoading(true);
    try {
      const data = await getSavedTracks(LIMIT, songsOffset);
      setSongs((prev) => [...prev, ...data.items.map((i) => i.track)]);
      setSongsOffset((o) => o + data.items.length);
    } catch {} finally {
      setSongsLoading(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemoving((s) => new Set(s).add(id));
    try {
      await unsaveTrack(id);
      setSongs((prev) => prev.filter((t) => t.id !== id));
      setSongsTotal((n) => n - 1);
    } catch {} finally {
      setRemoving((s) => { const n = new Set(s); n.delete(id); return n; });
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 p-4">
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-12 h-12 text-gray-700">
          <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
        </svg>
        <p className="text-white font-semibold">Connect Spotify to see your library</p>
        <button
          onClick={login}
          className="px-5 py-2.5 rounded-xl bg-green-500 text-black font-bold text-sm hover:bg-green-400 transition-colors"
        >
          Connect Spotify
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">My Library</h1>
        </div>

        {/* Tabs */}
        <div className="flex bg-white/[0.03] border border-white/[0.08] rounded-xl p-1 gap-1 mb-6 w-fit">
          {([["songs", "Liked Songs"], ["playlists", "My Playlists"]] as [Tab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                tab === id
                  ? "bg-green-500/15 text-green-400 border border-green-500/30"
                  : "text-gray-500 hover:text-gray-300 border border-transparent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Liked Songs */}
        {tab === "songs" && (
          <>
            {songsTotal > 0 && (
              <p className="text-xs text-gray-600 mb-3">
                {songsTotal} liked {songsTotal === 1 ? "song" : "songs"}
              </p>
            )}
            {songsLoading && songs.length === 0 ? (
              <div className="flex justify-center py-16">
                <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
              </div>
            ) : songs.length === 0 ? (
              <p className="text-center text-gray-600 py-16 text-sm">No liked songs yet</p>
            ) : (
              <div className="flex flex-col gap-0.5">
                {songs.map((track) => (
                  <SongRow
                    key={track.id}
                    track={track}
                    removing={removing.has(track.id)}
                    onRemove={handleRemove}
                  />
                ))}
                {songs.length < songsTotal && (
                  <button
                    onClick={loadMoreSongs}
                    disabled={songsLoading}
                    className="mt-4 mx-auto flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 text-sm font-medium transition-colors disabled:opacity-50"
                  >
                    {songsLoading ? (
                      <span className="w-4 h-4 border-2 border-gray-600 border-t-green-500 rounded-full animate-spin" />
                    ) : null}
                    Load more
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* My Playlists */}
        {tab === "playlists" && (
          <>
            {playlistsLoading ? (
              <div className="flex justify-center py-16">
                <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
              </div>
            ) : playlists.length === 0 ? (
              <p className="text-center text-gray-600 py-16 text-sm">No playlists found</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {playlists.map((pl) => (
                  <PlaylistCard key={pl.id} pl={pl} />
                ))}
              </div>
            )}

            {/* Similar / Discover playlists */}
            {(similarLoading || similarPlaylists.length > 0) && (
              <div className="mt-10">
                <div className="flex items-center gap-2 mb-4">
                  <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest">Discover similar</h2>
                  <div className="flex-1 h-px bg-white/[0.06]" />
                </div>
                {similarLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="w-5 h-5 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {similarPlaylists.map((pl) => {
                      const cover = pl.images[0]?.url;
                      const href = pl.external_urls?.spotify ?? `https://open.spotify.com/playlist/${pl.id}`;
                      return (
                        <a
                          key={pl.id}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="group flex flex-col bg-[#0c0e13] border border-white/[0.07] rounded-xl overflow-hidden hover:border-green-500/20 hover:shadow-[0_0_20px_rgba(74,222,128,0.05)] transition-all"
                        >
                          {cover ? (
                            <img src={cover} alt={pl.name} className="w-full aspect-square object-cover" />
                          ) : (
                            <div className="w-full aspect-square bg-white/[0.04] flex items-center justify-center">
                              <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-gray-700">
                                <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
                              </svg>
                            </div>
                          )}
                          <div className="p-2.5">
                            <p className="text-xs text-white font-medium truncate group-hover:text-green-400 transition-colors">
                              {pl.name}
                            </p>
                            {pl.owner?.display_name && (
                              <p className="text-[10px] text-gray-600 truncate mt-0.5">by {pl.owner.display_name}</p>
                            )}
                          </div>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
