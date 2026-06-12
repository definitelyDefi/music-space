import {useEffect, useRef} from "react";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import useSpotifyActions from "~/hooks/useSpotifyActions";
import {getStoredAnonId, clearAnonId} from "~/hooks/useUserIdentity";

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL as string) || "/api";

export default function useProfileSetup() {
  const {isConnected, user} = useSpotifyAuth();
  const {getTopArtists} = useSpotifyActions();
  const doneRef = useRef(false);

  useEffect(() => {
    if (!isConnected || !user || doneRef.current) return;
    doneRef.current = true;

    const spotifyId = `spotify:${user.id}`;

    // Merge anonymous signals into the Spotify profile (todo 10)
    const anonId = getStoredAnonId();
    if (anonId) {
      fetch(`${BACKEND_URL}/user/merge`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({from_id: anonId, to_id: spotifyId}),
      })
        .then(() => clearAnonId())
        .catch(() => {});
    }

    // Bootstrap taste fingerprint from Spotify top artists (todo 11)
    getTopArtists(20, "medium_term")
      .then((artists) => {
        const topArtists = artists.map((a) => a.name);
        const genreCount: Record<string, number> = {};
        artists.forEach((a) => a.genres.forEach((g) => {
          genreCount[g] = (genreCount[g] || 0) + 1;
        }));
        const topGenres = Object.entries(genreCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([g]) => g);

        const profile = {topArtists, topGenres, updatedAt: Date.now()};

        if (typeof window !== "undefined") {
          localStorage.setItem("musicspace_fingerprint", JSON.stringify(profile));
        }

        return fetch(`${BACKEND_URL}/user/profile/${encodeURIComponent(spotifyId)}`, {
          method: "PUT",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({profile}),
        });
      })
      .catch(() => {});
  }, [isConnected, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
}
