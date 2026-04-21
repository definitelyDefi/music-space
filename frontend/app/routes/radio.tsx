import type {Route} from "./+types/home";
import {useState, useEffect, useRef, useCallback} from "react";
import PageWrapper from "~/components/ui/PageWrapper";
import {MapContainer, TileLayer, Tooltip, useMap, useMapEvents} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-markercluster";
import {Marker} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Radio | Music Space"},
    {name: "description", content: "Tune into a continuous stream of music recommendations. Let Music Space be your personal radio station."},
    {property: "og:title", content: "Radio | Music Space"},
    {property: "og:description", content: "A continuous stream of music recommendations tailored to your taste."},
  ];
}

async function fetchIcyTitle(streamUrl: string, signal: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(streamUrl, {headers: {"Icy-MetaData": "1"}, signal, cache: "no-store"});
    const metaint = parseInt(res.headers.get("icy-metaint") || "0", 10);
    if (!metaint || !res.body) return null;
    const reader = res.body.getReader();
    let buffer = new Uint8Array(0);
    const MAX_BYTES = metaint + 4096;
    while (buffer.length < MAX_BYTES) {
      const {done, value} = await reader.read();
      if (done || signal.aborted) break;
      const merged = new Uint8Array(buffer.length + value.length);
      merged.set(buffer);
      merged.set(value, buffer.length);
      buffer = merged;
    }
    reader.cancel().catch(() => {});
    if (buffer.length <= metaint) return null;
    const metaLenByte = buffer[metaint];
    if (!metaLenByte) return null;
    const metaLen = metaLenByte * 16;
    if (buffer.length < metaint + 1 + metaLen) return null;
    const metaBytes = buffer.slice(metaint + 1, metaint + 1 + metaLen);
    const metaStr = new TextDecoder("utf-8").decode(metaBytes).replace(/\0/g, "");
    const match = metaStr.match(/StreamTitle='([^']*)'/);
    return match?.[1]?.trim() || null;
  } catch {
    return null;
  }
}

const API_SERVERS = [
  "https://all.api.radio-browser.info",
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
];

const GENRE_FILTERS = [
  {label: "All", tag: ""},
  {label: "Pop", tag: "pop"},
  {label: "Rock", tag: "rock"},
  {label: "Jazz", tag: "jazz"},
  {label: "Classical", tag: "classical"},
  {label: "Electronic", tag: "electronic"},
  {label: "News", tag: "news"},
  {label: "Talk", tag: "talk"},
  {label: "Hip-Hop", tag: "hip-hop"},
];

function randomServer() {
  return API_SERVERS[Math.floor(Math.random() * API_SERVERS.length)];
}

async function fetchStations(tag = "", name = "") {
  const base = randomServer();
  const common = "hidebroken=true&order=votes&reverse=true&has_geo_info=true";

  if (name) {
    const url = `${base}/json/stations/search?limit=300&${common}&name=${encodeURIComponent(name)}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`;
    return filterValid(await fetch(url).then((r) => r.json()).catch(() => []));
  }

  const offsets = tag ? [0] : [0, 1000];
  const results = await Promise.all(
    offsets.map((offset) => {
      const url = `${base}/json/stations/search?limit=1000&${common}&offset=${offset}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`;
      return fetch(url).then((r) => r.json()).catch(() => []);
    }),
  );
  const seen = new Set<string>();
  return filterValid(
    results.flat().filter((s) => {
      if (seen.has(s.stationuuid)) return false;
      seen.add(s.stationuuid);
      return true;
    }),
  );
}

function filterValid(data: any[]) {
  return data.filter((s) => s.geo_lat && s.geo_long && Math.abs(s.geo_lat) < 90 && Math.abs(s.geo_long) < 180 && s.url_resolved);
}

function createMarkerIcon(isActive: boolean) {
  if (isActive) {
    return L.divIcon({
      html: `
        <div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;">
          <div style="position:absolute;width:36px;height:36px;border-radius:50%;background:rgba(74,222,128,0.15);border:1.5px solid rgba(74,222,128,0.5);animation:pingRing 1.4s ease-out infinite;"></div>
          <div style="width:18px;height:18px;border-radius:50%;background:#4ade80;border:2.5px solid #fff;box-shadow:0 0 14px rgba(74,222,128,0.9),0 2px 6px rgba(0,0,0,0.6);z-index:1;"></div>
        </div>`,
      className: "",
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });
  }
  return L.divIcon({
    html: `
      <div style="width:32px;height:36px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;cursor:pointer;padding-top:4px;">
        <div style="width:14px;height:14px;border-radius:50% 50% 50% 0;background:#16a34a;border:2px solid rgba(74,222,128,0.5);box-shadow:0 2px 6px rgba(0,0,0,0.5);transform:rotate(-45deg);transition:all .15s;"></div>
      </div>`,
    className: "",
    iconSize: [32, 36],
    iconAnchor: [16, 32],
  });
}

function createClusterIcon(cluster: L.MarkerCluster) {
  const count = cluster.getChildCount();
  const size = count > 500 ? 44 : count > 100 ? 40 : 34;
  const fontSize = count > 999 ? 9 : 11;
  return L.divIcon({
    html: `
      <div style="width:${size}px;height:${size}px;border-radius:50%;
        background:rgba(22,163,74,0.18);border:1.5px solid rgba(74,222,128,0.45);
        display:flex;align-items:center;justify-content:center;
        font-family:monospace;font-size:${fontSize}px;color:#4ade80;font-weight:700;
        box-shadow:0 2px 8px rgba(0,0,0,0.5);">
        ${count > 999 ? "999+" : count}
      </div>`,
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function FlyTo({target}: {target: [number, number] | null}) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 7, {animate: true, duration: 1.2});
  }, [target]);
  return null;
}

function MapBoundsListener({onBoundsChange}: {onBoundsChange: (b: L.LatLngBounds) => void}) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => onBoundsChange(map.getBounds()),
  });
  useEffect(() => { onBoundsChange(map.getBounds()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function PlayerPanel({station, isPlaying, nowPlaying, onToggle, onClose, onPrev, onNext, hasPrev, hasNext, volume, onVolume}: {
  station: any; isPlaying: boolean; nowPlaying: string | null;
  onToggle: () => void; onClose: () => void; onPrev: () => void; onNext: () => void;
  hasPrev: boolean; hasNext: boolean; volume: number; onVolume: (v: number) => void;
}) {
  const tags = (station?.tags || "").split(",").filter(Boolean).slice(0, 3);

  return (
    <div className={`fixed bottom-0 left-0 right-0 sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:w-[580px] sm:max-w-[calc(100vw-32px)]
      z-[1000] bg-[#030712]/98 border-t sm:border border-white/10 sm:rounded-xl backdrop-blur-xl px-4 py-4 sm:p-5
      transition-all duration-400 ease-out
      ${station ? "translate-y-0 opacity-100" : "translate-y-full sm:translate-y-16 opacity-0 pointer-events-none"}`}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#0d1f17] border border-green-400/20 flex items-center justify-center text-base flex-shrink-0 overflow-hidden">
          {station?.favicon ? (
            <img src={station.favicon} alt="" className="w-full h-full object-cover rounded-lg" onError={(e) => {(e.currentTarget as HTMLImageElement).style.display = "none";}} />
          ) : "📻"}
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-bold text-white text-sm sm:text-base truncate leading-tight">{station?.name || "—"}</div>
          {nowPlaying ? (
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0 animate-pulse" />
              <span className="text-[11px] text-green-400 font-mono truncate">{nowPlaying}</span>
            </div>
          ) : (
            <div className="text-[10px] text-gray-500 font-mono mt-0.5">
              {station?.country || station?.countrycode || "—"} · {station?.codec || "MP3"} · {station?.bitrate || "?"}kbps
            </div>
          )}
          <div className="flex gap-1 mt-1 flex-wrap">
            {station?.countrycode && (
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full border border-green-400/30 text-green-400">{station.countrycode}</span>
            )}
            {tags.map((t: string) => (
              <span key={t} className="text-[9px] font-mono px-1.5 py-0.5 rounded-full border border-white/10 text-gray-500">{t.trim()}</span>
            ))}
          </div>
        </div>

        <button onClick={onClose} className="text-gray-600 hover:text-gray-300 transition-colors p-1.5 rounded-lg hover:bg-white/5 flex-shrink-0">✕</button>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={onPrev} disabled={!hasPrev}
          className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:border-white/30 disabled:opacity-25 disabled:cursor-not-allowed transition-all flex-shrink-0"
          title="Previous station">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
        </button>

        <button onClick={onToggle}
          className="w-10 h-10 rounded-full bg-green-400 text-black flex items-center justify-center flex-shrink-0 hover:scale-105 active:scale-95 transition-transform">
          {isPlaying
            ? <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
            : <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M8 5v14l11-7z" /></svg>}
        </button>

        <button onClick={onNext} disabled={!hasNext}
          className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:border-white/30 disabled:opacity-25 disabled:cursor-not-allowed transition-all flex-shrink-0"
          title="Next station">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
        </button>

        <div className="flex items-center gap-[2px] h-5">
          {Array.from({length: 10}, (_, i) => (
            <div key={i} className="w-[3px] rounded-sm bg-green-400" style={{height: isPlaying ? `${4 + ((i * 7 + 3) % 14)}px` : "3px", opacity: isPlaying ? 0.8 : 0.2, animation: isPlaying ? `waveAnim 0.7s ease-in-out ${i * 0.08}s infinite alternate` : "none", transition: "height 0.3s, opacity 0.3s"}} />
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1">
          <svg className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
          </svg>
          <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => onVolume(parseFloat(e.target.value))}
            className="flex-1 accent-green-400 cursor-pointer" style={{height: "3px"}} />
        </div>
      </div>
    </div>
  );
}

export default function Radio() {
  const [stations, setStations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState("");
  const [search, setSearch] = useState("");
  const [currentStation, setCurrentStation] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [emptyResult, setEmptyResult] = useState(false);
  const [mapBounds, setMapBounds] = useState<L.LatLngBounds | null>(null);

  const audioRef = useRef(new Audio());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const npAbort = useRef<AbortController | null>(null);
  const npTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setShowList(window.innerWidth >= 640); }, []);

  const load = useCallback(async (tag = "", name = "") => {
    setLoading(true);
    setEmptyResult(false);
    try {
      const data = await fetchStations(tag, name);
      setStations(data);
      if (data.length === 0) setEmptyResult(true);
    } catch {
      showToast("Failed to load stations");
      setEmptyResult(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load("", ""); }, []);
  useEffect(() => { audioRef.current.volume = volume; }, [volume]);
  useEffect(() => {
    const audio = audioRef.current;
    return () => { audio.pause(); stopNP(); };
  }, []);

  function stopNP() {
    npAbort.current?.abort();
    if (npTimer.current) clearTimeout(npTimer.current);
  }

  function startNP(url: string) {
    stopNP();
    setNowPlaying(null);
    const poll = async () => {
      const ctrl = new AbortController();
      npAbort.current = ctrl;
      const tid = setTimeout(() => ctrl.abort(), 6000);
      const title = await fetchIcyTitle(url, ctrl.signal);
      clearTimeout(tid);
      if (!ctrl.signal.aborted) {
        if (title) setNowPlaying(title);
        npTimer.current = setTimeout(poll, 15000);
      }
    };
    poll();
  }

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  function openStation(s: any) {
    const audio = audioRef.current;
    audio.pause();
    audio.src = s.url_resolved;
    audio.volume = volume;
    setCurrentStation(s);
    setIsPlaying(false);
    setNowPlaying(null);
    audio.play()
      .then(() => { setIsPlaying(true); startNP(s.url_resolved); })
      .catch(() => showToast("Stream unavailable — try another station"));
    audio.onplaying = () => setIsPlaying(true);
    audio.onerror = () => { showToast("Stream error — try another station"); setIsPlaying(false); stopNP(); };
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!currentStation) return;
    if (isPlaying) { audio.pause(); setIsPlaying(false); stopNP(); }
    else { audio.play().catch(() => showToast("Playback failed")); setIsPlaying(true); startNP(currentStation.url_resolved); }
  }

  function closePlayer() {
    audioRef.current.pause();
    stopNP();
    setIsPlaying(false);
    setCurrentStation(null);
    setNowPlaying(null);
  }

  const currentIndex = currentStation ? stations.findIndex((s) => s.stationuuid === currentStation.stationuuid) : -1;
  function goToStation(index: number) {
    const s = stations[index];
    if (!s) return;
    openStation(s);
    if (s.geo_lat && s.geo_long) setFlyTarget([s.geo_lat, s.geo_long]);
  }

  async function handleFilter(tag: string) {
    setActiveTag(tag);
    setSearch("");
    await load(tag, "");
  }

  async function handleSearch() {
    await load(activeTag, search);
  }

  const countries = new Set(stations.map((s) => s.countrycode).filter(Boolean)).size;

  return (
    <PageWrapper>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-lg sm:text-2xl font-bold text-green-400 leading-snug">
          <span className="block sm:inline">📻 Worldwide Radio</span>{" "}
          <span className="block sm:inline text-white text-base sm:text-2xl font-normal">Live Global Stations</span>
        </h1>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex gap-4 font-mono text-[10px] text-gray-600">
            <span>STATIONS <span className="text-green-400">{stations.length.toLocaleString()}</span></span>
            <span>COUNTRIES <span className="text-green-400">{countries}</span></span>
          </div>
          <button
            onClick={() => setShowList((v) => !v)}
            className={`px-3 py-2 rounded-xl border flex items-center justify-center bg-white/[0.03] transition-all duration-200 ease-in-out hover:bg-white/[0.06] hover:scale-105 ${showList ? "border-green-400/50 text-green-400" : "border-white/[0.08] text-white"}`}
          >
            <span className="text-sm">☰</span>
          </button>
        </div>
      </div>

      <div className="mb-3 flex gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Search by station name or country..."
          className="flex-1 bg-[#0c0e13] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 font-mono focus:outline-none focus:border-green-500/50 transition-colors"
        />
        <button
          onClick={handleSearch}
          disabled={loading}
          className="px-4 py-2 rounded-xl border border-white/[0.08] text-green-400 font-mono text-xs uppercase tracking-widest bg-white/[0.03] hover:bg-white/[0.06] hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
        >
          {loading ? "···" : "Find"}
        </button>
      </div>

      <div className="mb-4 flex gap-1.5 flex-wrap">
        {GENRE_FILTERS.map(({label, tag}) => (
          <button
            key={tag}
            onClick={() => handleFilter(tag)}
            disabled={loading}
            className={`px-3 py-1.5 rounded-full text-xs font-mono uppercase tracking-wide border transition-all duration-200 disabled:opacity-60 ${
              activeTag === tag
                ? "border-green-500/60 text-green-400 bg-green-400/8"
                : "border-white/[0.08] text-gray-500 hover:border-green-400/30 hover:text-gray-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="relative rounded-xl overflow-hidden border border-white/10" style={{height: "clamp(320px, 55vw, 520px)"}}>
        {loading && (
          <div className="absolute inset-0 z-[1100] flex flex-col items-center justify-center bg-[#030712]/95 gap-3">
            <div className="text-green-400 font-bold text-xl tracking-widest font-mono animate-pulse">LOADING...</div>
            <div className="w-40 h-[2px] bg-gray-800 rounded overflow-hidden">
              <div className="h-full bg-green-400 rounded" style={{animation: "loadbar 1.4s ease-in-out infinite"}} />
            </div>
            <div className="text-gray-600 font-mono text-[10px] tracking-widest">FETCHING STATIONS</div>
          </div>
        )}

        {!loading && emptyResult && (
          <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-[#030712]/80 gap-2 pointer-events-none">
            <div className="text-3xl">📭</div>
            <div className="text-gray-400 font-mono text-sm">No stations found</div>
            <div className="text-gray-600 font-mono text-xs">Try a different search or filter</div>
          </div>
        )}

        <MapContainer center={[20, 10]} zoom={2} style={{height: "100%", width: "100%", background: "#060a10"}} zoomControl={false} attributionControl={false}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {flyTarget && <FlyTo target={flyTarget} />}
          <MapBoundsListener onBoundsChange={setMapBounds} />
          <MarkerClusterGroup iconCreateFunction={createClusterIcon} maxClusterRadius={40} showCoverageOnHover={false} spiderfyOnMaxZoom>
            {stations.map((s) => {
              const isActive = currentStation?.stationuuid === s.stationuuid && isPlaying;
              const genre = s.tags ? s.tags.split(",").filter(Boolean).slice(0, 2).map((t: string) => t.trim()).join(" · ") : "";
              return (
                <Marker key={s.stationuuid} position={[s.geo_lat, s.geo_long]} icon={createMarkerIcon(isActive)}
                  eventHandlers={{click: () => { openStation(s); setFlyTarget([s.geo_lat, s.geo_long]); }}}>
                  <Tooltip direction="top" offset={[0, -6]} opacity={1} className="radio-tooltip">
                    <div className="font-semibold text-white text-[12px] leading-tight mb-0.5">{s.name}</div>
                    <div className="text-[10px] text-gray-400 leading-tight">
                      {[s.country || s.countrycode, s.bitrate ? `${s.bitrate}kbps` : null, genre].filter(Boolean).join(" · ")}
                    </div>
                    {isActive && nowPlaying && (
                      <div className="text-[10px] text-green-400 mt-0.5 truncate max-w-[180px]">▶ {nowPlaying}</div>
                    )}
                  </Tooltip>
                </Marker>
              );
            })}
          </MarkerClusterGroup>
        </MapContainer>

        {(() => {
          const listStations = mapBounds ? stations.filter((s) => mapBounds.contains([s.geo_lat, s.geo_long])) : stations;
          const isFiltered = mapBounds && listStations.length < stations.length;
          return (
            <div className={`absolute top-0 right-0 bottom-0 z-[900] w-64 sm:w-72 flex flex-col bg-[#030712]/97 border-l border-white/10 backdrop-blur-md transition-transform duration-300 ${showList ? "translate-x-0" : "translate-x-full"}`}>
              <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 flex-shrink-0">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-gray-600">Stations</span>
                  {isFiltered && <span className="ml-1.5 text-[9px] font-mono text-green-400/60">in view</span>}
                </div>
                <span className="font-mono text-[10px] text-green-400">
                  {listStations.length.toLocaleString()}
                  {isFiltered && <span className="text-gray-700">/{stations.length.toLocaleString()}</span>}
                </span>
              </div>
              <div className="overflow-y-auto flex-1 py-1">
                {listStations.slice(0, 200).map((s, i) => {
                  const active = currentStation?.stationuuid === s.stationuuid;
                  const genreTags = s.tags ? s.tags.split(",").filter(Boolean).slice(0, 2) : [];
                  return (
                    <div key={s.stationuuid || i}
                      onClick={() => { openStation(s); if (s.geo_lat && s.geo_long) setFlyTarget([s.geo_lat, s.geo_long]); if (window.innerWidth < 640) setShowList(false); }}
                      className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors border-b border-white/[0.03] ${active ? "bg-green-400/10 border-l-2 border-l-green-400" : "hover:bg-white/[0.04]"}`}
                    >
                      <div className="w-8 h-8 rounded-md bg-[#0d1f17] border border-green-400/10 flex items-center justify-center flex-shrink-0 overflow-hidden text-sm">
                        {s.favicon ? (
                          <img src={s.favicon} alt="" className="w-full h-full object-cover rounded-md" onError={(e) => {(e.currentTarget as HTMLImageElement).style.display = "none";(e.currentTarget.parentElement!.textContent = "📻");}} />
                        ) : "📻"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={`text-[12px] font-medium truncate leading-tight ${active ? "text-green-400" : "text-white"}`}>{s.name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {s.countrycode && <span className="text-[9px] font-mono text-gray-600">{s.countrycode}</span>}
                          {s.bitrate > 0 && <span className="text-[9px] font-mono text-gray-700">{s.bitrate}k</span>}
                          {genreTags.slice(0, 1).map((t: string) => (
                            <span key={t} className="text-[9px] font-mono px-1 py-px rounded bg-white/[0.04] text-gray-600 truncate max-w-[70px]">{t.trim()}</span>
                          ))}
                        </div>
                        {active && nowPlaying && <div className="text-[9px] font-mono text-green-400 truncate mt-0.5">▶ {nowPlaying}</div>}
                      </div>
                      {active && isPlaying && (
                        <div className="flex items-end gap-[2px] h-4 flex-shrink-0">
                          {[5, 9, 6, 11, 7].map((h, i) => (
                            <div key={i} className="w-[2px] rounded-sm bg-green-400" style={{height: `${h}px`, animation: `waveAnim 0.6s ease-in-out ${i * 0.1}s infinite alternate`}} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="absolute bottom-1.5 left-3 z-[500] font-mono text-[9px] text-gray-700 pointer-events-none select-none">radio-browser.info</div>
      </div>

      <div className="flex sm:hidden gap-4 font-mono text-[10px] text-gray-600 mt-2.5">
        <span>STATIONS <span className="text-green-400">{stations.length.toLocaleString()}</span></span>
        <span>COUNTRIES <span className="text-green-400">{countries}</span></span>
      </div>

      <PlayerPanel
        station={currentStation} isPlaying={isPlaying} nowPlaying={nowPlaying}
        onToggle={togglePlay} onClose={closePlayer}
        onPrev={() => goToStation(currentIndex - 1)} onNext={() => goToStation(currentIndex + 1)}
        hasPrev={currentIndex > 0} hasNext={currentIndex >= 0 && currentIndex < stations.length - 1}
        volume={volume} onVolume={setVolume}
      />

      {toast && (
        <div className="fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-[2000] bg-[#0d0d10] border border-red-500/25 px-5 py-2.5 rounded-lg font-mono text-xs text-red-400 pointer-events-none whitespace-nowrap shadow-xl">
          {toast}
        </div>
      )}

      <style>{`
        .leaflet-tile { filter: brightness(0.35) saturate(0.2) hue-rotate(175deg); }
        .leaflet-container { background: #060a10 !important; }
        .leaflet-control-attribution { display: none !important; }
        .leaflet-control-zoom { display: none !important; }
        .radio-tooltip.leaflet-tooltip {
          background: rgba(3,7,18,0.96);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 8px;
          padding: 7px 10px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.7);
          max-width: 200px;
        }
        .radio-tooltip.leaflet-tooltip::before { display: none; }
        @keyframes waveAnim { from { height: 3px; } to { height: 16px; } }
        @keyframes loadbar { 0% { width:10%;margin-left:0 } 50% { width:50%;margin-left:25% } 100% { width:10%;margin-left:90% } }
        @keyframes pingRing { 0% { transform:scale(0.6);opacity:0.8; } 100% { transform:scale(1.6);opacity:0; } }
      `}</style>
    </PageWrapper>
  );
}
