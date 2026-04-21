import {useCallback} from "react";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import type {Track} from "~/types";

export type TimeRange = "short_term" | "medium_term" | "long_term";

export type SpotifyPlaylist = {
  id: string;
  name: string;
  description?: string;
  images: {url: string}[];
  tracks: {total: number};
  external_urls?: {spotify: string};
  owner?: {display_name: string};
};

export type SpotifyTrack = {
  id: string;
  name: string;
  artists: {id: string; name: string}[];
  album: {id: string; name: string; images: {url: string}[]};
  duration_ms: number;
  preview_url: string | null;
  external_urls: {spotify: string};
  uri: string;
};

export type SpotifyArtist = {
  id: string;
  name: string;
  images: {url: string}[];
  genres: string[];
};

export type SavedTrackItem = {
  added_at: string;
  track: SpotifyTrack;
};

export type RecentlyPlayedItem = {
  track: SpotifyTrack;
  played_at: string;
};

export type PaginatedTracks = {
  items: SavedTrackItem[];
  total: number;
  next: string | null;
};

export function extractSpotifyId(spotifyUrl?: string): string | null {
  if (!spotifyUrl) return null;
  const m = spotifyUrl.match(/\/track\/([A-Za-z0-9]+)/);
  return m?.[1] || null;
}

export function trackUri(id: string): string {
  return `spotify:track:${id}`;
}

export function spotifyToAppTrack(st: SpotifyTrack): Track {
  return {
    title: st.name,
    artist: st.artists.map((a) => a.name).join(", "),
    cover_url: st.album.images[0]?.url,
    spotify_url: st.external_urls.spotify,
    preview_url: st.preview_url,
    duration_ms: st.duration_ms,
  };
}

export default function useSpotifyActions() {
  const {getToken} = useSpotifyAuth();

  const api = useCallback(async <T = any>(path: string, options: RequestInit = {}): Promise<T> => {
    const token = await getToken();
    if (!token) throw new Error("Not authenticated with Spotify");
    const res = await fetch(`https://api.spotify.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    if (res.status === 204) return null as T;
    if (!res.ok) throw new Error(`Spotify API ${res.status}: ${path}`);
    return res.json();
  }, [getToken]);

  // ── Tracks ──────────────────────────────────────────────────────

  const isSavedTrack = useCallback(async (id: string): Promise<boolean> => {
    const data = await api<boolean[]>(`/me/tracks/contains?ids=${id}`);
    return data[0];
  }, [api]);

  const saveTrack = useCallback(async (id: string): Promise<void> => {
    await api(`/me/tracks?ids=${id}`, {method: "PUT"});
  }, [api]);

  const unsaveTrack = useCallback(async (id: string): Promise<void> => {
    await api(`/me/tracks?ids=${id}`, {method: "DELETE"});
  }, [api]);

  const getSavedTracks = useCallback(async (limit = 50, offset = 0): Promise<PaginatedTracks> => {
    return api<PaginatedTracks>(`/me/tracks?limit=${limit}&offset=${offset}`);
  }, [api]);

  // ── Playlists ────────────────────────────────────────────────────

  const getPlaylists = useCallback(async (): Promise<SpotifyPlaylist[]> => {
    const data = await api<{items: SpotifyPlaylist[]}>("/me/playlists?limit=50");
    return data.items;
  }, [api]);

  const getPlaylist = useCallback(async (id: string): Promise<SpotifyPlaylist> => {
    return api<SpotifyPlaylist>(`/playlists/${id}?fields=id,name,description,images,tracks(total)`);
  }, [api]);

  const getPlaylistTracks = useCallback(async (playlistId: string, limit = 50, offset = 0): Promise<PaginatedTracks> => {
    const data = await api<{
      items: {added_at: string; track: SpotifyTrack | null; is_local: boolean}[];
      total: number;
      next: string | null;
    }>(`/playlists/${playlistId}/tracks?limit=${limit}&offset=${offset}`);
    return {
      items: data.items
        .filter((i) => i.track && !i.is_local)
        .map((i) => ({added_at: i.added_at, track: i.track!})),
      total: data.total,
      next: data.next,
    };
  }, [api]);

  const addToPlaylist = useCallback(async (playlistId: string, id: string): Promise<void> => {
    await api(`/playlists/${playlistId}/tracks`, {
      method: "POST",
      body: JSON.stringify({uris: [trackUri(id)]}),
    });
  }, [api]);

  const removeFromPlaylist = useCallback(async (playlistId: string, id: string): Promise<void> => {
    await api(`/playlists/${playlistId}/tracks`, {
      method: "DELETE",
      body: JSON.stringify({tracks: [{uri: trackUri(id)}]}),
    });
  }, [api]);

  const createPlaylist = useCallback(async (name: string): Promise<SpotifyPlaylist> => {
    const me = await api<{id: string}>("/me");
    return api(`/users/${me.id}/playlists`, {
      method: "POST",
      body: JSON.stringify({name, public: false, description: "Created with Music Space"}),
    });
  }, [api]);

  // ── Personalization ──────────────────────────────────────────────

  const getTopArtists = useCallback(async (limit = 8, timeRange: TimeRange = "medium_term"): Promise<SpotifyArtist[]> => {
    const data = await api<{items: SpotifyArtist[]}>(`/me/top/artists?limit=${limit}&time_range=${timeRange}`);
    return data.items;
  }, [api]);

  const getTopTracks = useCallback(async (limit = 8, timeRange: TimeRange = "medium_term"): Promise<SpotifyTrack[]> => {
    const data = await api<{items: SpotifyTrack[]}>(`/me/top/tracks?limit=${limit}&time_range=${timeRange}`);
    return data.items;
  }, [api]);

  const searchPlaylists = useCallback(async (query: string, limit = 6): Promise<SpotifyPlaylist[]> => {
    const data = await api<{playlists: {items: (SpotifyPlaylist | null)[]}}>(`/search?q=${encodeURIComponent(query)}&type=playlist&limit=${limit}`);
    return data.playlists.items.filter(Boolean) as SpotifyPlaylist[];
  }, [api]);

  const getRecentlyPlayed = useCallback(async (limit = 10): Promise<RecentlyPlayedItem[]> => {
    const data = await api<{items: RecentlyPlayedItem[]}>(`/me/player/recently-played?limit=${limit}`);
    return data.items;
  }, [api]);

  const getRecentTracks = useCallback(async (limit = 5): Promise<string[]> => {
    const items = await getRecentlyPlayed(limit);
    return items.map((i) => i.track.artists[0]?.name).filter(Boolean);
  }, [getRecentlyPlayed]);

  return {
    isSavedTrack, saveTrack, unsaveTrack, getSavedTracks,
    getPlaylists, getPlaylist, getPlaylistTracks,
    addToPlaylist, removeFromPlaylist, createPlaylist,
    getTopArtists, getTopTracks, searchPlaylists,
    getRecentlyPlayed, getRecentTracks,
  };
}
