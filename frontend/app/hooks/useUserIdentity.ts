import {useMemo} from "react";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";

export const ANON_KEY = "musicspace_anon_id";

export function getOrCreateAnonId(): string {
  if (typeof window === "undefined") return "anon";
  let id = localStorage.getItem(ANON_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(ANON_KEY, id);
  }
  return id;
}

export function getStoredAnonId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ANON_KEY);
}

export function clearAnonId(): void {
  if (typeof window !== "undefined") localStorage.removeItem(ANON_KEY);
}

export default function useUserIdentity() {
  const {isConnected, user} = useSpotifyAuth();
  // Create UUID once on mount; stable across re-renders even when not connected.
  const anonId = useMemo(() => getOrCreateAnonId(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (isConnected && user) {
    return {userId: `spotify:${user.id}`, isAnonymous: false};
  }
  return {userId: anonId, isAnonymous: true};
}
