import {useState} from "react";

type ArtistFull = {
  name: string;
  image_url?: string | null;
  genres?: string[];
  spotify_url?: string;
  deezer_url?: string;
  lastfm_url?: string;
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

export default function ArtistHeader({artist, enriching = false}: {artist: ArtistFull; enriching?: boolean}) {
  const [imgError, setImgError] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);

  if (!artist?.name) return null;

  const bio = artist.bio?.trim();
  const bioTruncated = bio && bio.length > 220 && !bioExpanded ? bio.slice(0, 220) + "…" : bio;

  const stats: {label: string; value: string}[] = [];
  if (artist.followers) stats.push({label: "followers", value: fmt(artist.followers)});
  if (artist.listeners) stats.push({label: "listeners", value: fmt(artist.listeners)});
  if (artist.playcount) stats.push({label: "scrobbles", value: fmt(artist.playcount)});
  if (artist.deezer_fans) stats.push({label: "fans", value: fmt(artist.deezer_fans)});

  return (
    <div className="mb-6 bg-[#0c0e13] border border-white/[0.07] rounded-xl p-4 transition-all duration-200 hover:border-green-500/20 hover:shadow-[0_0_28px_rgba(74,222,128,0.06)]">
      <div className="flex gap-4 items-start">
        {artist.image_url && !imgError ? (
          <img
            src={artist.image_url}
            alt={artist.name}
            className="w-24 h-24 rounded-xl object-cover border border-white/[0.06] flex-shrink-0"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-24 h-24 rounded-xl bg-gray-800/60 border border-white/[0.06] flex items-center justify-center text-3xl flex-shrink-0">
            🎤
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold text-white truncate">{artist.name}</h2>
          {artist.genres && artist.genres.length > 0 && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{artist.genres.slice(0, 4).join(" · ")}</p>
          )}
          {artist.popularity != null && (
            <div className="flex items-center gap-2 mt-2">
              <div className="flex-1 h-1 bg-white/[0.06] rounded-full max-w-[140px]">
                <div
                  className="h-1 bg-green-500 rounded-full transition-all duration-500"
                  style={{width: `${artist.popularity}%`}}
                />
              </div>
              <span className="text-[10px] text-gray-600">{artist.popularity}/100</span>
            </div>
          )}
          {stats.length > 0 ? (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-2">
              {stats.map((s) => (
                <span key={s.label} className="text-xs text-gray-600">
                  <span className="text-gray-200 font-medium">{s.value}</span> {s.label}
                </span>
              ))}
            </div>
          ) : enriching ? (
            <div className="flex gap-2 mt-2">
              <div className="h-3 bg-white/[0.05] rounded animate-pulse w-16" />
              <div className="h-3 bg-white/[0.05] rounded animate-pulse w-20" />
            </div>
          ) : null}
        </div>
      </div>

      {bio ? (
        <p className="mt-3 text-xs text-gray-500 leading-relaxed">
          {bioTruncated}
          {bio.length > 220 && (
            <button
              onClick={() => setBioExpanded((p) => !p)}
              className="ml-1 text-green-400 hover:text-green-300 text-xs font-medium transition-colors"
            >
              {bioExpanded ? "less" : "more"}
            </button>
          )}
        </p>
      ) : enriching ? (
        <div className="mt-3 space-y-1.5">
          <div className="h-3 bg-white/[0.05] rounded animate-pulse w-full" />
          <div className="h-3 bg-white/[0.05] rounded animate-pulse w-4/5" />
          <div className="h-3 bg-white/[0.05] rounded animate-pulse w-3/5" />
        </div>
      ) : null}

      {artist.similar && artist.similar.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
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

      <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-white/[0.05]">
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
      </div>
    </div>
  );
}
