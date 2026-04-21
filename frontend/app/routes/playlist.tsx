import {useState, useEffect} from "react";
import {useParams, useNavigate, Link} from "react-router-dom";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {type SpotifyTrack, type SpotifyPlaylist} from "~/hooks/useSpotifyActions";
import PlaylistPicker from "~/components/ui/PlaylistPicker";
import AudioPreview from "~/components/ui/AudioPreview";

export function meta() {
  return [{title: "Playlist — Music Space"}];
}

function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function PlaylistTrackRow({
  track,
  index,
  playlistId,
  removing,
  onRemove,
}: {
  track: SpotifyTrack;
  index: number;
  playlistId: string;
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
        {/* Index */}
        <span className="hidden sm:block w-5 text-center text-xs text-gray-600 flex-shrink-0">
          {index + 1}
        </span>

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

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white truncate font-medium leading-tight">{track.name}</p>
          <p className="text-xs text-gray-500 truncate mt-0.5">
            {track.artists.map((a) => a.name).join(", ")}
          </p>
        </div>

        {/* Preview */}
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
            title="Add to another playlist"
            className="p-1.5 text-gray-600 hover:text-green-400 transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </button>
          <button
            onClick={() => onRemove(track.id)}
            title="Remove from playlist"
            className="p-1.5 text-gray-600 hover:text-red-400 transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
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

export default function PlaylistDetail() {
  const {id} = useParams<{id: string}>();
  const {isConnected} = useSpotifyAuth();
  const {getPlaylist, getPlaylistTracks, removeFromPlaylist} = useSpotifyActions();

  const [playlist, setPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [tracks, setTracks] = useState<SpotifyTrack[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [headerLoading, setHeaderLoading] = useState(false);
  const [removing, setRemoving] = useState<Set<string>>(new Set());

  const LIMIT = 50;

  useEffect(() => {
    if (!isConnected || !id) return;
    setHeaderLoading(true);
    getPlaylist(id).then(setPlaylist).catch(() => {}).finally(() => setHeaderLoading(false));
  }, [isConnected, id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isConnected || !id) return;
    setLoading(true);
    getPlaylistTracks(id, LIMIT, 0)
      .then((data) => {
        setTracks(data.items.map((i) => i.track));
        setTotal(data.total);
        setOffset(data.items.length);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isConnected, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getPlaylistTracks(id, LIMIT, offset);
      setTracks((prev) => [...prev, ...data.items.map((i) => i.track)]);
      setOffset((o) => o + data.items.length);
    } catch {} finally {
      setLoading(false);
    }
  };

  const handleRemove = async (trackId: string) => {
    if (!id) return;
    setRemoving((s) => new Set(s).add(trackId));
    try {
      await removeFromPlaylist(id, trackId);
      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      setTotal((n) => n - 1);
    } catch {} finally {
      setRemoving((s) => { const n = new Set(s); n.delete(trackId); return n; });
    }
  };

  const cover = playlist?.images?.[0]?.url;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Back */}
        <Link
          to="/library?tab=playlists"
          className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-white transition-colors mb-6"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          My Library
        </Link>

        {/* Playlist header */}
        {headerLoading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
          </div>
        ) : playlist ? (
          <div className="flex items-end gap-5 mb-8">
            {cover ? (
              <img
                src={cover}
                alt={playlist.name}
                className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl object-cover border border-white/[0.08] flex-shrink-0"
              />
            ) : (
              <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center flex-shrink-0">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-12 h-12 text-gray-700">
                  <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
                </svg>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Playlist</p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white truncate">{playlist.name}</h1>
              {playlist.description && (
                <p className="text-sm text-gray-500 mt-1 line-clamp-2"
                  dangerouslySetInnerHTML={{__html: playlist.description}} />
              )}
              <p className="text-xs text-gray-600 mt-2">{total} tracks</p>
            </div>
          </div>
        ) : null}

        {/* Track list */}
        {loading && tracks.length === 0 ? (
          <div className="flex justify-center py-16">
            <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
          </div>
        ) : tracks.length === 0 ? (
          <p className="text-center text-gray-600 py-16 text-sm">This playlist is empty</p>
        ) : (
          <>
            <div className="flex flex-col gap-0.5">
              {tracks.map((track, i) => (
                <PlaylistTrackRow
                  key={`${track.id}-${i}`}
                  track={track}
                  index={i}
                  playlistId={id!}
                  removing={removing.has(track.id)}
                  onRemove={handleRemove}
                />
              ))}
            </div>
            {tracks.length < total && (
              <button
                onClick={loadMore}
                disabled={loading}
                className="mt-6 mx-auto flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-gray-600 border-t-green-500 rounded-full animate-spin" />
                ) : null}
                Load more
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
