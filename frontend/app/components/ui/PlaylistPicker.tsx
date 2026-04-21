import {useState, useEffect} from "react";
import {AnimatePresence, motion} from "framer-motion";
import useSpotifyActions, {type SpotifyPlaylist} from "~/hooks/useSpotifyActions";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  trackId: string;
  trackName: string;
};

export default function PlaylistPicker({isOpen, onClose, trackId, trackName}: Props) {
  const {getPlaylists, addToPlaylist, createPlaylist} = useSpotifyActions();
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [toast, setToast] = useState<{msg: string; ok: boolean} | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    getPlaylists()
      .then(setPlaylists)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  const showToast = (msg: string, ok: boolean) => {
    setToast({msg, ok});
    setTimeout(() => setToast(null), 2500);
  };

  const handleAdd = async (playlist: SpotifyPlaylist) => {
    setAdding(playlist.id);
    try {
      await addToPlaylist(playlist.id, trackId);
      showToast(`Added to "${playlist.name}"`, true);
      setTimeout(onClose, 1200);
    } catch {
      showToast("Failed to add track", false);
    } finally {
      setAdding(null);
    }
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setAdding("new");
    try {
      const pl = await createPlaylist(newName.trim());
      await addToPlaylist(pl.id, trackId);
      showToast(`Created "${pl.name}" and added track`, true);
      setCreating(false);
      setNewName("");
      setTimeout(onClose, 1200);
    } catch {
      showToast("Failed to create playlist", false);
    } finally {
      setAdding(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.15}}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            initial={{y: 20, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            exit={{y: 20, opacity: 0}}
            transition={{duration: 0.18}}
            className="w-full sm:max-w-sm bg-[#0c0e13] border border-white/[0.08] border-b-0 sm:border-b rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06]">
              <div>
                <p className="text-sm font-semibold text-white">Add to playlist</p>
                <p className="text-xs text-gray-500 truncate max-w-[220px] mt-0.5">{trackName}</p>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="w-7 h-7 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Toast */}
            {toast && (
              <div className={`mx-4 mt-3 px-3 py-2 rounded-xl text-xs font-medium ${toast.ok ? "bg-green-500/15 text-green-400 border border-green-500/25" : "bg-red-500/15 text-red-400 border border-red-500/25"}`}>
                {toast.msg}
              </div>
            )}

            {/* Create new */}
            <div className="px-4 pt-3 pb-2">
              {creating ? (
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                    placeholder="Playlist name…"
                    className="flex-1 bg-white/[0.05] border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-green-500/40"
                  />
                  <button
                    onClick={handleCreate}
                    disabled={adding === "new" || !newName.trim()}
                    className="px-3 py-2 rounded-xl bg-green-500/15 border border-green-500/30 text-green-400 text-sm font-medium hover:bg-green-500/25 disabled:opacity-50 transition-colors"
                  >
                    {adding === "new" ? "…" : "Create"}
                  </button>
                  <button onClick={() => { setCreating(false); setNewName(""); }} className="text-gray-500 hover:text-gray-300 text-sm">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-white/[0.10] text-gray-400 hover:text-white hover:border-white/[0.20] transition-colors text-sm"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                  New playlist
                </button>
              )}
            </div>

            {/* Playlist list */}
            <div className="overflow-y-auto max-h-72 px-2 pb-safe">
              {loading ? (
                <div className="flex justify-center py-8">
                  <div className="w-5 h-5 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                </div>
              ) : playlists.length === 0 ? (
                <p className="text-center text-xs text-gray-600 py-6">No playlists found</p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() => handleAdd(pl)}
                    disabled={!!adding}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors group disabled:opacity-60"
                  >
                    {pl.images[0]?.url ? (
                      <img src={pl.images[0].url} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0 border border-white/[0.06]" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/[0.06] flex items-center justify-center flex-shrink-0">
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-gray-600">
                          <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
                        </svg>
                      </div>
                    )}
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-sm text-white truncate group-hover:text-green-400 transition-colors">{pl.name}</p>
                      <p className="text-xs text-gray-600">{pl.tracks.total} tracks</p>
                    </div>
                    {adding === pl.id && (
                      <div className="w-4 h-4 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin flex-shrink-0" />
                    )}
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
