import {memo, useMemo, useState, useEffect, useCallback} from "react";
import AudioPreview from "~/components/ui/AudioPreview";
import ShareCard from "~/components/ui/ShareCard";
import PlaylistPicker from "~/components/ui/PlaylistPicker";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions, {extractSpotifyId} from "~/hooks/useSpotifyActions";

const isMobile =
  typeof window !== "undefined" &&
  (navigator.maxTouchPoints > 0 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent));

function deepLink(key: string, webUrl: string): string {
  if (!isMobile) return webUrl;
  if (key === "spotify_url") {
    const m = webUrl.match(/\/track\/([A-Za-z0-9]+)/);
    if (m) return `spotify:track:${m[1]}`;
  }
  if (key === "deezer_url") {
    const m = webUrl.match(/\/track\/(\d+)/);
    if (m) return `deezer://www.deezer.com/track/${m[1]}`;
  }
  // music.apple.com is a Universal Link on iOS — opens Music app automatically.
  return webUrl;
}

interface Track {
  title: string;
  artist: string;
  cover_url?: string;
  spotify_url?: string;
  deezer_url?: string;
  preview_url?: string | null;
  lastfm_url?: string;
  genre?: string[];
  style?: string[];
  year?: string | null;
  label?: string[];
}

const PLACEHOLDER = "2a96cbd8b46e442fc41c2b86b821562f.png";

const PLATFORM_LINKS = [
  {key: "spotify_url", label: "Spotify", cls: "text-green-400 border-green-500/25 bg-green-500/[0.07] hover:bg-green-500/[0.14]"},
  {key: "deezer_url",  label: "Deezer",  cls: "text-blue-400  border-blue-500/25  bg-blue-500/[0.07]  hover:bg-blue-500/[0.14]"},
  {key: "lastfm_url",  label: "Last.fm", cls: "text-red-400   border-red-500/25   bg-red-500/[0.07]   hover:bg-red-500/[0.14]"},
] as const;

function TrackCard({track, initialSaved, onFeedback}: {
  track: Track;
  initialSaved?: boolean;
  onFeedback?: (artist: string, liked: boolean) => void;
}) {
  const [shareOpen, setShareOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [saved, setSaved] = useState(initialSaved ?? false);
  const [savePending, setSavePending] = useState(false);
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);

  const handleFeedback = useCallback((liked: boolean) => {
    const next = liked ? "like" : "dislike";
    setFeedback((prev) => (prev === next ? null : next));
    onFeedback?.(track.artist, liked);
  }, [onFeedback, track.artist]);
  const {isConnected} = useSpotifyAuth();
  const {isSavedTrack, saveTrack, unsaveTrack} = useSpotifyActions();
  const spotifyId = extractSpotifyId(track.spotify_url);

  useEffect(() => {
    if (initialSaved !== undefined || !isConnected || !spotifyId) return;
    isSavedTrack(spotifyId).then(setSaved).catch(() => {});
  }, [isConnected, spotifyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveToggle = async () => {
    if (!spotifyId || savePending) return;
    setSavePending(true);
    try {
      if (saved) { await unsaveTrack(spotifyId); setSaved(false); }
      else { await saveTrack(spotifyId); setSaved(true); }
    } catch {} finally {
      setSavePending(false);
    }
  };

  const isPlaceholder = !track.cover_url || track.cover_url.includes(PLACEHOLDER);
  const tags = useMemo(
    () => [...(track.genre ?? []), ...(track.style ?? [])].slice(0, 5),
    [track.genre, track.style],
  );
  const moreHref = useMemo(
    () => `/recommendations?q=${encodeURIComponent(`${track.title} - ${track.artist}`)}&type=track`,
    [track.title, track.artist],
  );
  const appleHref = useMemo(
    () => `https://music.apple.com/search?term=${encodeURIComponent(`${track.artist} ${track.title}`)}`,
    [track.artist, track.title],
  );
  const youtubeHref = useMemo(
    () => `https://music.youtube.com/search?q=${encodeURIComponent(`${track.artist} ${track.title}`)}`,
    [track.artist, track.title],
  );
  const shareLink = track.spotify_url ?? track.lastfm_url ?? (typeof window !== "undefined" ? window.location.origin + moreHref : moreHref);

  return (
    <>
      <div className="group relative bg-[#0c0e13] border border-white/[0.07] rounded-xl transition-all duration-200 hover:border-green-500/20 hover:shadow-[0_0_28px_rgba(74,222,128,0.06)]">
        {/* ── Main content row ── */}
        <div className="p-4 flex gap-4">
          {/* Cover art */}
          {isPlaceholder ? (
            <div className="flex-shrink-0 w-[72px] h-[72px] rounded-xl bg-gray-800/60 border border-white/[0.06] flex items-center justify-center text-gray-700">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8">
                <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
              </svg>
            </div>
          ) : (
            <img
              src={track.cover_url}
              alt={track.title}
              loading="lazy"
              className="flex-shrink-0 w-[72px] h-[72px] rounded-xl object-cover border border-white/[0.06]"
            />
          )}

          {/* Text info */}
          <div className="flex-1 min-w-0">
            {/* Title + More like this */}
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-white text-sm sm:text-[15px] leading-snug line-clamp-2">
                {track.title}
              </p>
              {/* More like this — desktop only, top-right */}
              <a
                href={moreHref}
                className="hidden sm:flex flex-shrink-0 items-center gap-0.5 text-[11px] text-gray-600 hover:text-green-400 transition-colors group/more mt-0.5"
                title="More like this"
              >
                <span className="group-hover/more:underline">More like this</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-3 h-3 flex-shrink-0">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </a>
            </div>

            {/* Artist + year */}
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5 truncate">
              {track.artist}
              {track.year && <span className="ml-2 text-gray-500">· {track.year}</span>}
            </p>

            {/* Genre / style tags */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[10px] px-1.5 py-px rounded-full border border-white/[0.08] text-gray-500 bg-white/[0.03]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Platform links */}
            <div className="flex flex-wrap items-center gap-1.5 mt-3">
              {PLATFORM_LINKS.map(({key, label, cls}) => {
                const webUrl = track[key as keyof Track] as string | undefined;
                if (!webUrl) return null;
                const href = deepLink(key, webUrl);
                const isAppScheme = href.startsWith("spotify:") || href.startsWith("deezer:");
                return (
                  <a
                    key={key}
                    href={href}
                    target={isAppScheme ? "_self" : "_blank"}
                    rel="noreferrer"
                    className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${cls}`}
                  >
                    {label}
                  </a>
                );
              })}
              <a
                href={appleHref}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-medium px-2.5 py-1 rounded-full border text-pink-400 border-pink-500/25 bg-pink-500/[0.07] hover:bg-pink-500/[0.14] transition-colors"
              >
                Apple Music
              </a>
              <a
                href={youtubeHref}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-medium px-2.5 py-1 rounded-full border text-red-400 border-red-500/25 bg-red-500/[0.07] hover:bg-red-500/[0.14] transition-colors"
              >
                YT Music
              </a>
            </div>
          </div>
        </div>

        {/* ── Bottom row ── */}
        <div className="px-4 pb-4 flex items-center gap-3">
          {/* Player */}
          {track.preview_url ? (
            <div className="flex-1">
              <AudioPreview src={track.preview_url} />
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Feedback: 👍 / 👎 */}
          <button
            onClick={() => handleFeedback(true)}
            title="Like — boost similar artists"
            aria-label="Like"
            className={`flex-shrink-0 p-1 transition-colors ${feedback === "like" ? "text-green-400" : "text-gray-600 hover:text-green-400"}`}
          >
            <svg viewBox="0 0 24 24" fill={feedback === "like" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
            </svg>
          </button>
          <button
            onClick={() => handleFeedback(false)}
            title="Dislike — hide similar artists"
            aria-label="Dislike"
            className={`flex-shrink-0 p-1 transition-colors ${feedback === "dislike" ? "text-red-400" : "text-gray-600 hover:text-red-400"}`}
          >
            <svg viewBox="0 0 24 24" fill={feedback === "dislike" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17" />
            </svg>
          </button>

          {/* Spotify save + playlist buttons */}
          {isConnected && spotifyId && (
            <>
              <button
                onClick={handleSaveToggle}
                disabled={savePending}
                title={saved ? "Remove from Liked Songs" : "Save to Liked Songs"}
                aria-label={saved ? "Remove from Liked Songs" : "Save to Liked Songs"}
                className={`flex-shrink-0 p-1 transition-colors ${saved ? "text-green-400" : "text-gray-600 hover:text-green-400"}`}
              >
                <svg viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
              <button
                onClick={() => setPlaylistOpen(true)}
                title="Add to playlist"
                aria-label="Add to playlist"
                className="flex-shrink-0 p-1 text-gray-600 hover:text-green-400 transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </button>
            </>
          )}

          {/* Share button */}
          <button
            onClick={() => setShareOpen(true)}
            className="flex-shrink-0 flex items-center gap-1 text-[11px] text-gray-600 hover:text-gray-300 transition-colors p-1"
            title="Share"
            aria-label="Share"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" />
            </svg>
          </button>

          {/* More like this — mobile */}
          <a
            href={moreHref}
            className="sm:hidden flex-shrink-0 flex items-center gap-0.5 text-[11px] text-gray-600 hover:text-green-400 transition-colors"
          >
            More like this
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-3 h-3">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>
      </div>

      <ShareCard
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        title={track.title}
        artist={track.artist}
        coverUrl={isPlaceholder ? null : track.cover_url}
        link={shareLink}
      />
      {spotifyId && (
        <PlaylistPicker
          isOpen={playlistOpen}
          onClose={() => setPlaylistOpen(false)}
          trackId={spotifyId}
          trackName={`${track.title} — ${track.artist}`}
        />
      )}
    </>
  );
}

export default memo(TrackCard);
