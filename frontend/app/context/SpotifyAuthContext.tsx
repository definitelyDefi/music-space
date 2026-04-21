import {createContext, useContext, useState, useEffect, useCallback, type ReactNode} from "react";

const SCOPES = [
  "user-read-private",
  "user-read-email",
  "user-library-read",
  "user-library-modify",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-public",
  "playlist-modify-private",
  "user-top-read",
  "user-read-recently-played",
].join(" ");

export const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string;
export const REDIRECT_URI =
  (import.meta.env.VITE_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "")) + "/callback";

const STORAGE_KEY = "musicspace_spotify_auth";
const VERIFIER_KEY = "musicspace_pkce_verifier";

type SpotifyUser = {
  display_name: string;
  id: string;
  images: {url: string}[];
};

type AuthState = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: SpotifyUser;
};

type SpotifyAuthContextType = {
  isConnected: boolean;
  user: SpotifyUser | null;
  login: () => Promise<void>;
  logout: () => void;
  getToken: () => Promise<string | null>;
};

const SpotifyAuthContext = createContext<SpotifyAuthContextType>({
  isConnected: false,
  user: null,
  login: async () => {},
  logout: () => {},
  getToken: async () => null,
});

function generateVerifier(): string {
  const array = new Uint8Array(96);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

async function generateChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export async function exchangeCodeForToken(code: string): Promise<AuthState> {
  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (!verifier) throw new Error("PKCE verifier missing — did you start login from this browser?");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {"Content-Type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id: SPOTIFY_CLIENT_ID,
      code_verifier: verifier,
    }).toString(),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  const data = await res.json();

  localStorage.removeItem(VERIFIER_KEY);

  const profileRes = await fetch("https://api.spotify.com/v1/me", {
    headers: {Authorization: `Bearer ${data.access_token}`},
  });
  const profile = await profileRes.json();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
    user: {display_name: profile.display_name || "Spotify User", id: profile.id, images: profile.images || []},
  };
}

export function saveAuthToStorage(auth: AuthState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
}

export function SpotifyAuthProvider({children}: {children: ReactNode}) {
  const [auth, setAuth] = useState<AuthState | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try { setAuth(JSON.parse(stored)); } catch { localStorage.removeItem(STORAGE_KEY); }
    }
  }, []);

  const saveAuth = useCallback((data: AuthState) => {
    setAuth(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, []);

  const logout = useCallback(() => {
    setAuth(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(VERIFIER_KEY);
  }, []);

  const getToken = useCallback(async (): Promise<string | null> => {
    if (!auth) return null;
    if (Date.now() < auth.expiresAt - 60_000) return auth.accessToken;

    try {
      const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {"Content-Type": "application/x-www-form-urlencoded"},
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: auth.refreshToken,
          client_id: SPOTIFY_CLIENT_ID,
        }).toString(),
      });
      if (!res.ok) throw new Error("refresh failed");
      const data = await res.json();
      const refreshed: AuthState = {
        ...auth,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || auth.refreshToken,
        expiresAt: Date.now() + data.expires_in * 1000,
      };
      saveAuth(refreshed);
      return refreshed.accessToken;
    } catch {
      logout();
      return null;
    }
  }, [auth, saveAuth, logout]);

  const login = useCallback(async () => {
    if (!SPOTIFY_CLIENT_ID) {
      alert("VITE_SPOTIFY_CLIENT_ID is not set in frontend/.env");
      return;
    }
    const verifier = generateVerifier();
    const challenge = await generateChallenge(verifier);
    localStorage.setItem(VERIFIER_KEY, verifier);

    window.location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      response_type: "code",
      redirect_uri: REDIRECT_URI,
      scope: SCOPES,
      code_challenge_method: "S256",
      code_challenge: challenge,
    });
  }, []);

  return (
    <SpotifyAuthContext.Provider value={{isConnected: !!auth, user: auth?.user || null, login, logout, getToken}}>
      {children}
    </SpotifyAuthContext.Provider>
  );
}

export function useSpotifyAuth() {
  return useContext(SpotifyAuthContext);
}
