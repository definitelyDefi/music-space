import {createContext, useCallback, useContext, useRef} from "react";

type StopFn = () => void;

interface AudioContextValue {
  register: (src: string, stop: StopFn) => void;
  unregister: (src: string) => void;
  requestPlay: (src: string) => void;
}

const AudioCtx = createContext<AudioContextValue>({
  register: () => {},
  unregister: () => {},
  requestPlay: () => {},
});

export function AudioProvider({children}: {children: React.ReactNode}) {
  const registry = useRef<Map<string, StopFn>>(new Map());
  const playing = useRef<string | null>(null);

  const register = useCallback((src: string, stop: StopFn) => {
    registry.current.set(src, stop);
  }, []);

  const unregister = useCallback((src: string) => {
    registry.current.delete(src);
    if (playing.current === src) playing.current = null;
  }, []);

  const requestPlay = useCallback((src: string) => {
    if (playing.current && playing.current !== src) {
      registry.current.get(playing.current)?.();
    }
    playing.current = src;
  }, []);

  return (
    <AudioCtx.Provider value={{register, unregister, requestPlay}}>
      {children}
    </AudioCtx.Provider>
  );
}

export function useAudioContext() {
  return useContext(AudioCtx);
}
