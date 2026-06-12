import {createContext, useContext, useState, useEffect, type ReactNode} from "react";

export interface Settings {
  shuffle: boolean;
  includeOriginal: boolean;
  depth: number;
  newReleasesOnly: boolean;
  decade: string | null; // e.g. "1980" means 1980–1989; null = all time
  undergroundOnly: boolean;
  hideSaved: boolean;
}

interface SettingsContextType extends Settings {
  setShuffle: (val: boolean) => void;
  setIncludeOriginal: (val: boolean) => void;
  setDepth: (val: number) => void;
  setNewReleasesOnly: (val: boolean) => void;
  setDecade: (val: string | null) => void;
  setUndergroundOnly: (val: boolean) => void;
  setHideSaved: (val: boolean) => void;
  isOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | null>(null);

const STORAGE_KEY = "musicspace_settings";

function loadFromStorage(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return {...defaults, ...JSON.parse(raw)};
  } catch {}
  return defaults;
}

const defaults: Settings = {
  shuffle: false,
  includeOriginal: true,
  depth: 1,
  newReleasesOnly: false,
  decade: null,
  undergroundOnly: false,
  hideSaved: false,
};

export function SettingsProvider({children}: {children: ReactNode}) {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setSettings(loadFromStorage());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  const setShuffle = (val: boolean) => setSettings((s) => ({...s, shuffle: val}));
  const setIncludeOriginal = (val: boolean) => setSettings((s) => ({...s, includeOriginal: val}));
  const setDepth = (val: number) => setSettings((s) => ({...s, depth: val}));
  const setNewReleasesOnly = (val: boolean) => setSettings((s) => ({...s, newReleasesOnly: val}));
  const setDecade = (val: string | null) => setSettings((s) => ({...s, decade: val}));
  const setUndergroundOnly = (val: boolean) => setSettings((s) => ({...s, undergroundOnly: val}));
  const setHideSaved = (val: boolean) => setSettings((s) => ({...s, hideSaved: val}));

  return (
    <SettingsContext.Provider
      value={{
        ...settings,
        setShuffle,
        setIncludeOriginal,
        setDepth,
        setNewReleasesOnly,
        setDecade,
        setUndergroundOnly,
        setHideSaved,
        isOpen,
        openSettings: () => setIsOpen(true),
        closeSettings: () => setIsOpen(false),
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextType {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
