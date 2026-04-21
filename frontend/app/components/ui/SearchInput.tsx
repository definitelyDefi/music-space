import {useEffect, useRef, useState} from "react";

interface PreviewProps {
  value: {title: string; artist?: string};
  onChange: (val: {title: string; artist?: string}) => void;
  mode?: "track" | "artist";
  onEnter?: () => void;
  placeholder?: string;
}

const backendUrl = ((import.meta as any).env?.VITE_BACKEND_URL || "http://localhost:8000").replace(/\/$/, "");

export function SearchInput({value, onChange, mode = "track", onEnter, placeholder}: PreviewProps) {
  const [suggestions, setSuggestions] = useState<{id: string; title: string; artist: string; cover: string}[]>([]);
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.title), 300);
    return () => clearTimeout(t);
  }, [value.title]);

  useEffect(() => {
    const onDocDown = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("touchstart", onDocDown);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("touchstart", onDocDown);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const fetchSuggestions = async () => {
      if (!debounced || pickedId) {
        setSuggestions([]);
        return;
      }
      try {
        const tokenRes = await fetch(`${backendUrl}/token`);
        const tokenJson = await tokenRes.json();
        const access_token = tokenJson?.access_token;
        if (!access_token) { setSuggestions([]); return; }

        const res = await fetch(
          `https://api.spotify.com/v1/search?q=${encodeURIComponent(debounced)}&type=${mode}&limit=5`,
          {headers: {Authorization: `Bearer ${access_token}`}}
        );
        const data = await res.json();

        if (mode === "track") {
          const items = data?.tracks?.items ?? [];
          setSuggestions(items.map((t: any) => ({
            id: t.id,
            title: t.name,
            artist: t.artists?.[0]?.name ?? "",
            cover: t.album?.images?.[1]?.url ?? "",
          })));
        } else {
          const items = data?.artists?.items ?? [];
          setSuggestions(items.map((a: any) => ({
            id: a.id,
            title: a.name,
            artist: "Artist",
            cover: a.images?.[1]?.url ?? "",
          })));
        }
        setOpen(true);
      } catch {
        setSuggestions([]);
        setOpen(false);
      }
    };
    fetchSuggestions();
  }, [debounced, mode, pickedId]);

  const showDropdown = open && suggestions.length > 0 && !pickedId;

  return (
    <div ref={wrapRef} className="relative w-full">
      <input
        type="text"
        value={value.title}
        onFocus={() => { if (!pickedId && suggestions.length > 0) setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { setOpen(false); onEnter?.(); }
        }}
        onChange={(e) => {
          setPickedId(null);
          setOpen(true);
          onChange({title: e.target.value});
        }}
        placeholder={placeholder ?? `Search by ${mode}`}
        className="
          w-full px-4 py-3 text-base rounded-xl
          bg-[#0c0e13] text-white
          border border-white/[0.08]
          placeholder-gray-600
          focus:outline-none focus:border-green-500/50 focus:ring-1 focus:ring-green-500/20
          transition-colors
        "
      />

      {showDropdown && (
        <div className="absolute z-20 w-full mt-1.5 bg-[#0c0e13] border border-white/[0.08] rounded-xl shadow-2xl max-h-60 overflow-y-auto overscroll-contain">
          {suggestions.map((s) => (
            <button
              key={s.id}
              type="button"
              className="w-full text-left flex items-center gap-3 px-3 py-3 hover:bg-white/[0.05] active:bg-white/[0.07] transition-colors first:rounded-t-xl last:rounded-b-xl"
              onClick={() => {
                setPickedId(s.id);
                setOpen(false);
                setSuggestions([]);
                onChange({
                  title: mode === "track" ? `${s.title} - ${s.artist}` : s.title,
                  artist: s.artist,
                });
              }}
            >
              {s.cover ? (
                <img
                  src={s.cover}
                  alt={s.title}
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-white/[0.06]"
                  loading="lazy"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-gray-800/60 border border-white/[0.06] flex-shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-white text-sm truncate">{s.title}</p>
                <p className="text-gray-500 text-xs truncate">{s.artist}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
