export type Track = {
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
  rank?: number;
  duration_ms?: number | null;
  source?: string[];
};
