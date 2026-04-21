import {memo, useState} from "react";

type Artist = {
  name: string;
  image_url?: string | null;
  genres?: string[];
  spotify_url?: string;
  deezer_url?: string;
  lastfm_url?: string;
  official_website?: string;
  bio?: string | null;
  listeners?: number | null;
  playcount?: number | null;
  followers?: number | null;
  popularity?: number | null;
  deezer_fans?: number | null;
  similar?: string[];
};

function fmt(n: number | null | undefined): string {
  if (n == null) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function ArtistCard({artist}: {artist: Artist}) {
  const [imgError, setImgError] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const encoded = encodeURIComponent(artist.name);

  const bio = artist.bio?.trim();
  const bioTruncated = bio && bio.length > 200 && !bioExpanded ? bio.slice(0, 200) + "…" : bio;

  const stats: {label: string; value: string}[] = [];
  if (artist.followers) stats.push({label: "Spotify followers", value: fmt(artist.followers)});
  if (artist.listeners) stats.push({label: "Last.fm listeners", value: fmt(artist.listeners)});
  if (artist.playcount) stats.push({label: "Scrobbles", value: fmt(artist.playcount)});
  if (artist.deezer_fans) stats.push({label: "Deezer fans", value: fmt(artist.deezer_fans)});

  return (
    <div className="flex flex-col gap-3 p-4 bg-[#0c0e13] border border-white/[0.07] rounded-xl transition-all duration-200 hover:border-green-500/20 hover:shadow-[0_0_28px_rgba(74,222,128,0.06)]">
      {/* Header row */}
      <div className="flex gap-4">
        {artist.image_url && !imgError ? (
          <img
            src={artist.image_url}
            alt={artist.name}
            className="w-20 h-20 rounded-xl object-cover border border-white/[0.06] flex-shrink-0"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-20 h-20 rounded-xl bg-gray-800/60 border border-white/[0.06] flex items-center justify-center text-gray-600 text-2xl flex-shrink-0">
            🎤
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-bold text-white truncate">{artist.name}</h3>
          {artist.genres && artist.genres.length > 0 && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{artist.genres.slice(0, 4).join(" · ")}</p>
          )}
          {artist.popularity != null && (
            <div className="flex items-center gap-2 mt-2">
              <div className="flex-1 h-1 bg-white/[0.06] rounded-full max-w-[100px]">
                <div
                  className="h-1 bg-green-500 rounded-full"
                  style={{width: `${artist.popularity}%`}}
                />
              </div>
              <span className="text-[10px] text-gray-600">{artist.popularity}/100</span>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      {stats.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {stats.map((s) => (
            <span key={s.label} className="text-xs text-gray-600">
              <span className="text-gray-300 font-medium">{s.value}</span> {s.label}
            </span>
          ))}
        </div>
      )}

      {/* Bio */}
      {bio && (
        <div className="text-xs text-gray-500 leading-relaxed">
          {bioTruncated}
          {bio.length > 200 && (
            <button
              onClick={() => setBioExpanded((p) => !p)}
              className="ml-1 text-green-400 hover:text-green-300 text-xs font-medium transition-colors"
            >
              {bioExpanded ? "less" : "more"}
            </button>
          )}
        </div>
      )}

      {/* Similar artists */}
      {artist.similar && artist.similar.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <span className="text-[10px] text-gray-600 self-center uppercase tracking-wider">Similar:</span>
          {artist.similar.map((name) => (
            <a
              key={name}
              href={`/recommendations?q=${encodeURIComponent(name)}&type=artist`}
              className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-gray-400 border border-white/[0.07] hover:border-green-500/30 hover:text-green-400 transition-colors"
            >
              {name}
            </a>
          ))}
        </div>
      )}

      {/* Platform links */}
      <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/[0.05]">
        {artist.spotify_url && (
          <a
            href={artist.spotify_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-full border text-green-400 border-green-500/25 bg-green-500/[0.07] hover:bg-green-500/[0.14] transition-colors"
          >
            Spotify
          </a>
        )}
        {artist.deezer_url && (
          <a
            href={artist.deezer_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-full border text-blue-400 border-blue-500/25 bg-blue-500/[0.07] hover:bg-blue-500/[0.14] transition-colors"
          >
            Deezer
          </a>
        )}
        {artist.lastfm_url && (
          <a
            href={artist.lastfm_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-full border text-red-400 border-red-500/25 bg-red-500/[0.07] hover:bg-red-500/[0.14] transition-colors"
          >
            Last.fm
          </a>
        )}
        {artist.official_website && (
          <a
            href={artist.official_website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-medium px-2.5 py-1.5 rounded-full border text-gray-400 border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] transition-colors"
          >
            Website
          </a>
        )}
      </div>
    </div>
  );
}

export default memo(ArtistCard);
