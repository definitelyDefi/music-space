import {createContext, useContext, useRef, useEffect, useCallback, type ReactNode} from "react";
import useUserIdentity from "~/hooks/useUserIdentity";

const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL as string) || "/api";
const FLUSH_THRESHOLD = 5;
const FLUSH_INTERVAL_MS = 30_000;

export type SignalAction = "like" | "dislike" | "skip" | "save";

export type SignalInput = {
  artist: string;
  genres?: string[];
  decade?: string;
  action: SignalAction;
};

type FullSignal = SignalInput & {user_id: string};

type SignalContextType = {
  queueSignal: (signal: SignalInput) => void;
};

const SignalContext = createContext<SignalContextType>({queueSignal: () => {}});

export function SignalProvider({children}: {children: ReactNode}) {
  const {userId} = useUserIdentity();
  const queue = useRef<FullSignal[]>([]);
  const userIdRef = useRef(userId);
  useEffect(() => { userIdRef.current = userId; });

  const flush = useCallback(() => {
    const batch = queue.current.splice(0);
    if (!batch.length) return;
    batch.forEach((signal) => {
      fetch(`${BACKEND_URL}/user/signal`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(signal),
      }).catch(() => {});
    });
  }, []);

  useEffect(() => {
    const id = setInterval(flush, FLUSH_INTERVAL_MS);
    return () => {
      clearInterval(id);
      flush();
    };
  }, [flush]);

  const queueSignal = useCallback((signal: SignalInput) => {
    queue.current.push({...signal, user_id: userIdRef.current});
    if (queue.current.length >= FLUSH_THRESHOLD) flush();
  }, [flush]);

  return (
    <SignalContext.Provider value={{queueSignal}}>
      {children}
    </SignalContext.Provider>
  );
}

export function useSignals() {
  return useContext(SignalContext);
}
