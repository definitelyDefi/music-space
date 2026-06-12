import type {Route} from "./+types/home";
import {useState, useEffect, useRef, useCallback, useMemo} from "react";
import {MapContainer, TileLayer, Tooltip, useMap, useMapEvents} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-markercluster";
import {Marker} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {useVirtualizer} from "@tanstack/react-virtual";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Radio — Music Space"},
    {name: "description", content: "Explore live radio stations from around the world."},
  ];
}

// ─── API ──────────────────────────────────────────────────────────────────────

const SERVERS = [
  "https://de1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
  "https://all.api.radio-browser.info",
];

async function fetchStations(tag = "", name = "", countrycode = ""): Promise<any[]> {
  const params = new URLSearchParams({
    limit: "2000",
    hidebroken: "true",
    order: "votes",
    reverse: "true",
    ...(name.trim() && {name: name.trim()}),
    ...(tag && {tag}),
    ...(countrycode && {countrycode}),
  });

  for (const base of SERVERS) {
    try {
      const res = await fetch(`${base}/json/stations/search?${params}`, {
        headers: {"User-Agent": "MusicSpace/1.0"},
      });
      if (!res.ok) continue;
      const data: any[] = await res.json();
      return data.filter((s) => s.url_resolved);
    } catch {
      continue;
    }
  }
  return [];
}

function hasGeo(s: any): boolean {
  return !!(s.geo_lat && s.geo_long && Math.abs(s.geo_lat) < 90 && Math.abs(s.geo_long) < 180);
}

// ─── ICY metadata ────────────────────────────────────────────────────────────

async function fetchIcyTitle(streamUrl: string, signal: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(streamUrl, {headers: {"Icy-MetaData": "1"}, signal, cache: "no-store"});
    const metaint = parseInt(res.headers.get("icy-metaint") || "0", 10);
    if (!metaint || !res.body) return null;
    const reader = res.body.getReader();
    let buffer = new Uint8Array(0);
    const MAX = metaint + 4096;
    while (buffer.length < MAX) {
      const {done, value} = await reader.read();
      if (done || signal.aborted) break;
      const merged = new Uint8Array(buffer.length + value.length);
      merged.set(buffer);
      merged.set(value, buffer.length);
      buffer = merged;
    }
    reader.cancel().catch(() => {});
    if (buffer.length <= metaint) return null;
    const metaLen = buffer[metaint] * 16;
    if (!metaLen || buffer.length < metaint + 1 + metaLen) return null;
    const metaStr = new TextDecoder().decode(buffer.slice(metaint + 1, metaint + 1 + metaLen)).replace(/\0/g, "");
    return metaStr.match(/StreamTitle='([^']*)'/)?.[1]?.trim() || null;
  } catch {
    return null;
  }
}

// ─── Favorites (localStorage) ─────────────────────────────────────────────────

const FAV_KEY = "radio_favorites";

function loadFavs(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); }
  catch { return new Set(); }
}

function saveFavs(set: Set<string>) {
  localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
}

// ─── Genre filters ────────────────────────────────────────────────────────────

const GENRES = [
  {label: "All",        tag: ""},
  {label: "Pop",        tag: "pop"},
  {label: "Rock",       tag: "rock"},
  {label: "Hip-Hop",    tag: "hip-hop"},
  {label: "Jazz",       tag: "jazz"},
  {label: "Classical",  tag: "classical"},
  {label: "Electronic", tag: "electronic"},
  {label: "R&B",        tag: "rnb"},
  {label: "Metal",      tag: "metal"},
  {label: "Country",    tag: "country"},
  {label: "Reggae",     tag: "reggae"},
  {label: "Blues",      tag: "blues"},
  {label: "Indie",      tag: "indie"},
  {label: "Chillout",   tag: "chillout"},
  {label: "News",       tag: "news"},
  {label: "Talk",       tag: "talk"},
];

// ─── Country quick-jump ───────────────────────────────────────────────────────

const COUNTRIES = [
  {flag: "🇺🇸", name: "United States", cc: "US", lat: 38, lng: -97, zoom: 4},
  {flag: "🇬🇧", name: "United Kingdom", cc: "GB", lat: 54, lng: -2, zoom: 5},
  {flag: "🇩🇪", name: "Germany",        cc: "DE", lat: 51, lng: 10, zoom: 5},
  {flag: "🇫🇷", name: "France",         cc: "FR", lat: 46, lng: 2,  zoom: 5},
  {flag: "🇳🇱", name: "Netherlands",    cc: "NL", lat: 52, lng: 5,  zoom: 6},
  {flag: "🇵🇱", name: "Poland",         cc: "PL", lat: 52, lng: 20, zoom: 5},
  {flag: "🇷🇺", name: "Russia",         cc: "RU", lat: 60, lng: 60, zoom: 3},
  {flag: "🇧🇷", name: "Brazil",         cc: "BR", lat: -15, lng: -47, zoom: 4},
  {flag: "🇪🇸", name: "Spain",          cc: "ES", lat: 40, lng: -4, zoom: 5},
  {flag: "🇮🇹", name: "Italy",          cc: "IT", lat: 42, lng: 12, zoom: 5},
  {flag: "🇨🇦", name: "Canada",         cc: "CA", lat: 56, lng: -96, zoom: 3},
  {flag: "🇦🇺", name: "Australia",      cc: "AU", lat: -27, lng: 133, zoom: 4},
  {flag: "🇯🇵", name: "Japan",          cc: "JP", lat: 36, lng: 138, zoom: 5},
  {flag: "🇮🇳", name: "India",          cc: "IN", lat: 22, lng: 79, zoom: 4},
  {flag: "🇦🇷", name: "Argentina",      cc: "AR", lat: -35, lng: -65, zoom: 4},
  {flag: "🇲🇽", name: "Mexico",         cc: "MX", lat: 24, lng: -102, zoom: 4},
  {flag: "🇹🇷", name: "Turkey",         cc: "TR", lat: 39, lng: 35, zoom: 5},
  {flag: "🇸🇪", name: "Sweden",         cc: "SE", lat: 62, lng: 16, zoom: 5},
  {flag: "🇵🇹", name: "Portugal",       cc: "PT", lat: 39, lng: -8, zoom: 6},
  {flag: "🇷🇴", name: "Romania",        cc: "RO", lat: 45, lng: 25, zoom: 6},
];

// ─── Map helpers ──────────────────────────────────────────────────────────────

function createMarkerIcon(active: boolean) {
  if (active) {
    return L.divIcon({
      html: `<div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;position:relative;">
        <div style="position:absolute;width:36px;height:36px;border-radius:50%;background:rgba(74,222,128,0.15);border:1.5px solid rgba(74,222,128,0.5);animation:pingRing 1.4s ease-out infinite;"></div>
        <div style="width:18px;height:18px;border-radius:50%;background:#4ade80;border:2.5px solid #fff;box-shadow:0 0 14px rgba(74,222,128,0.9);z-index:1;"></div>
      </div>`,
      className: "", iconSize: [40, 40], iconAnchor: [20, 20],
    });
  }
  return L.divIcon({
    html: `<div style="width:24px;height:28px;display:flex;flex-direction:column;align-items:center;padding-top:3px;">
      <div style="width:12px;height:12px;border-radius:50% 50% 50% 0;background:#16a34a;border:1.5px solid rgba(74,222,128,0.5);box-shadow:0 2px 6px rgba(0,0,0,0.5);transform:rotate(-45deg);"></div>
    </div>`,
    className: "", iconSize: [24, 28], iconAnchor: [12, 28],
  });
}

function createClusterIcon(cluster: any) {
  const count = cluster.getChildCount();
  const size = count > 500 ? 44 : count > 100 ? 40 : 34;
  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:rgba(22,163,74,0.18);border:1.5px solid rgba(74,222,128,0.45);display:flex;align-items:center;justify-content:center;font-size:11px;color:#4ade80;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.5);">
      ${count > 999 ? "999+" : count}
    </div>`,
    className: "", iconSize: [36, 36], iconAnchor: [18, 18],
  });
}

function FlyTo({target, zoom}: {target: [number, number] | null; zoom?: number}) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, zoom ?? 7, {animate: true, duration: 1.2});
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function MapBoundsListener({onBoundsChange, onZoomChange}: {
  onBoundsChange: (b: L.LatLngBounds) => void;
  onZoomChange: (z: number) => void;
}) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => { onBoundsChange(map.getBounds()); onZoomChange(map.getZoom()); },
  });
  useEffect(() => { onBoundsChange(map.getBounds()); onZoomChange(map.getZoom()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// ─── Station row (list view) ──────────────────────────────────────────────────

function StationRow({station, active, nowPlaying, isPlaying, isFav, onClick, onFav, onInfo}: {
  station: any; active: boolean; nowPlaying: string | null; isPlaying: boolean;
  isFav: boolean; onClick: () => void; onFav: (e: React.MouseEvent) => void; onInfo: (e: React.MouseEvent) => void;
}) {
  const tags = (station.tags || "").split(",").filter(Boolean).slice(0, 2).map((t: string) => t.trim());
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors border-b border-white/[0.04] last:border-0 ${
        active ? "bg-green-500/[0.08]" : "hover:bg-white/[0.04]"
      }`}
    >
      <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center flex-shrink-0 overflow-hidden">
        {station.favicon ? (
          <img src={station.favicon} alt="" className="w-full h-full object-cover rounded-lg"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-gray-600">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
          </svg>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate leading-tight ${active ? "text-green-400" : "text-white"}`}>
          {station.name}
        </p>
        {active && nowPlaying ? (
          <p className="text-[11px] text-green-400/80 truncate mt-0.5">▶ {nowPlaying}</p>
        ) : (
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            {station.countrycode && <span className="text-[10px] text-gray-600">{station.countrycode}</span>}
            {station.bitrate > 0 && <span className="text-[10px] text-gray-700">· {station.bitrate}k</span>}
            {tags[0] && <span className="text-[10px] text-gray-600 capitalize">· {tags[0]}</span>}
          </div>
        )}
      </div>

      {active && isPlaying && (
        <div className="flex items-end gap-[2px] h-4 flex-shrink-0">
          {[5, 9, 6, 11, 7].map((h, i) => (
            <div key={i} className="w-[2px] rounded-sm bg-green-400"
              style={{height: `${h}px`, animation: `waveAnim 0.6s ease-in-out ${i * 0.1}s infinite alternate`}} />
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
        <button onClick={onFav}
          className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${isFav ? "text-yellow-400" : "text-gray-700 hover:text-gray-400"}`}>
          <svg viewBox="0 0 24 24" fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
          </svg>
        </button>
        <button onClick={onInfo}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-700 hover:text-gray-400 transition-colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
        </button>
      </div>
    </button>
  );
}

// ─── Station detail sidebar ────────────────────────────────────────────────────

function StationDetail({station, isFav, onFav, onPlay, isPlaying, isActive, onClose, similar}: {
  station: any; isFav: boolean; onFav: () => void; onPlay: (s?: any) => void;
  isPlaying: boolean; isActive: boolean; onClose: () => void; similar: any[];
}) {
  const tags = (station.tags || "").split(",").filter(Boolean).map((t: string) => t.trim()).slice(0, 8);

  return (
    <div className="flex flex-col h-full bg-[#0c0e13] overflow-y-auto">
      {/* Header */}
      <div className="flex items-start gap-3 p-4 border-b border-white/[0.06]">
        <div className="w-14 h-14 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center flex-shrink-0 overflow-hidden">
          {station.favicon ? (
            <img src={station.favicon} alt="" className="w-full h-full object-cover rounded-xl"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-gray-600">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
            </svg>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-sm leading-tight">{station.name}</p>
          {station.country && <p className="text-xs text-gray-500 mt-0.5">{station.country}</p>}
          {station.language && <p className="text-[11px] text-gray-600 mt-0.5 capitalize">{station.language}</p>}
        </div>
        <button onClick={onClose} className="w-7 h-7 flex items-center justify-center text-gray-600 hover:text-white transition-colors flex-shrink-0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {/* Actions */}
        <div className="flex gap-2">
          <button onClick={onPlay}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-500/[0.1] border border-green-500/25 text-green-400 text-sm font-medium hover:bg-green-500/[0.18] transition-colors">
            {isActive && isPlaying
              ? <><svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg> Pause</>
              : <><svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 ml-0.5"><path d="M8 5v14l11-7z" /></svg> Play</>}
          </button>
          <button onClick={onFav}
            className={`w-10 flex items-center justify-center rounded-xl border transition-colors ${
              isFav ? "border-yellow-500/30 bg-yellow-500/[0.08] text-yellow-400" : "border-white/[0.08] text-gray-500 hover:text-white"
            }`}>
            <svg viewBox="0 0 24 24" fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
            </svg>
          </button>
          {station.homepage && (
            <a href={station.homepage} target="_blank" rel="noopener noreferrer"
              className="w-10 flex items-center justify-center rounded-xl border border-white/[0.08] text-gray-500 hover:text-white transition-colors">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          )}
        </div>

        {/* Meta */}
        <div className="grid grid-cols-2 gap-2">
          {[
            ["Bitrate", station.bitrate ? `${station.bitrate} kbps` : "—"],
            ["Codec",   station.codec || "—"],
            ["Votes",   station.votes?.toLocaleString() || "—"],
            ["Country", station.countrycode || "—"],
          ].map(([label, value]) => (
            <div key={label} className="bg-white/[0.03] border border-white/[0.05] rounded-xl p-3">
              <p className="text-[10px] text-gray-600 mb-0.5">{label}</p>
              <p className="text-xs text-white font-medium">{value}</p>
            </div>
          ))}
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div>
            <p className="text-[10px] text-gray-600 mb-2 uppercase tracking-wider">Tags</p>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t: string) => (
                <span key={t} className="px-2 py-0.5 rounded-full text-[11px] border border-white/[0.07] text-gray-500 capitalize">{t}</span>
              ))}
            </div>
          </div>
        )}

        {/* Similar stations */}
        {similar.length > 0 && (
          <div>
            <p className="text-[10px] text-gray-600 mb-2 uppercase tracking-wider">Similar stations</p>
            <div className="flex flex-col gap-1">
              {similar.map((s) => (
                <button key={s.stationuuid} onClick={() => { onPlay(s); }}
                  className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/[0.04] transition-colors text-left w-full">
                  <div className="w-7 h-7 rounded-lg bg-white/[0.04] border border-white/[0.05] flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {s.favicon ? (
                      <img src={s.favicon} alt="" className="w-full h-full object-cover rounded-lg"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3 h-3 text-gray-700">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white truncate leading-tight">{s.name}</p>
                    <p className="text-[10px] text-gray-600">{s.countrycode}{s.bitrate ? ` · ${s.bitrate}k` : ""}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Player panel ─────────────────────────────────────────────────────────────

function PlayerPanel({station, isPlaying, nowPlaying, onToggle, onClose, onPrev, onNext, hasPrev, hasNext, volume, onVolume, isFav, onFav}: {
  station: any; isPlaying: boolean; nowPlaying: string | null;
  onToggle: () => void; onClose: () => void; onPrev: () => void; onNext: () => void;
  hasPrev: boolean; hasNext: boolean; volume: number; onVolume: (v: number) => void;
  isFav: boolean; onFav: () => void;
}) {
  const tags = (station?.tags || "").split(",").filter(Boolean).slice(0, 2);

  return (
    <div className={`fixed bottom-0 left-0 right-0 sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2 sm:w-[580px] sm:max-w-[calc(100vw-32px)]
      z-[1000] bg-[#0c0e13]/98 border-t sm:border border-white/[0.08] sm:rounded-2xl backdrop-blur-xl px-4 py-4
      transition-all duration-300 ease-out shadow-2xl
      ${station ? "translate-y-0 opacity-100" : "translate-y-full sm:translate-y-8 opacity-0 pointer-events-none"}`}
    >
      <div className="flex items-center gap-3 mb-3.5">
        <div className="w-10 h-10 rounded-xl bg-green-500/[0.08] border border-green-500/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
          {station?.favicon ? (
            <img src={station.favicon} alt="" className="w-full h-full object-cover rounded-xl"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4.5 h-4.5 text-green-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
            </svg>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-sm truncate leading-tight">{station?.name}</p>
          {nowPlaying ? (
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
              <span className="text-[11px] text-green-400 truncate">{nowPlaying}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              {station?.countrycode && <span className="text-[10px] text-gray-500">{station.countrycode}</span>}
              {station?.codec && <span className="text-[10px] text-gray-600">· {station.codec}</span>}
              {station?.bitrate > 0 && <span className="text-[10px] text-gray-600">· {station.bitrate}kbps</span>}
              {tags.map((t: string) => (
                <span key={t} className="text-[10px] text-gray-600 capitalize">· {t.trim()}</span>
              ))}
            </div>
          )}
        </div>

        <button onClick={onFav}
          className={`w-7 h-7 flex items-center justify-center rounded-xl transition-colors flex-shrink-0 ${isFav ? "text-yellow-400" : "text-gray-600 hover:text-gray-300"}`}>
          <svg viewBox="0 0 24 24" fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
          </svg>
        </button>

        <button onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-xl text-gray-600 hover:text-white hover:bg-white/[0.06] transition-colors flex-shrink-0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={onPrev} disabled={!hasPrev}
          className="w-8 h-8 rounded-full border border-white/[0.08] flex items-center justify-center text-gray-500 hover:text-white hover:border-white/20 disabled:opacity-25 disabled:cursor-not-allowed transition-all">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
        </button>

        <button onClick={onToggle}
          className="w-10 h-10 rounded-full bg-green-500 hover:bg-green-400 active:scale-95 text-black flex items-center justify-center flex-shrink-0 transition-all shadow-[0_0_16px_rgba(74,222,128,0.3)]">
          {isPlaying
            ? <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
            : <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 ml-0.5"><path d="M8 5v14l11-7z" /></svg>}
        </button>

        <button onClick={onNext} disabled={!hasNext}
          className="w-8 h-8 rounded-full border border-white/[0.08] flex items-center justify-center text-gray-500 hover:text-white hover:border-white/20 disabled:opacity-25 disabled:cursor-not-allowed transition-all">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
        </button>

        <div className="flex items-end gap-[2px] h-4">
          {Array.from({length: 8}, (_, i) => (
            <div key={i} className="w-[2.5px] rounded-sm bg-green-400"
              style={{height: isPlaying ? `${4 + ((i * 7 + 3) % 12)}px` : "3px", opacity: isPlaying ? 0.7 : 0.2,
                animation: isPlaying ? `waveAnim 0.7s ease-in-out ${i * 0.09}s infinite alternate` : "none",
                transition: "height 0.3s, opacity 0.3s"}} />
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1">
          <svg className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
          </svg>
          <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => onVolume(parseFloat(e.target.value))}
            className="flex-1 accent-green-400 cursor-pointer h-1" />
        </div>
      </div>
    </div>
  );
}

// ─── Virtualized list ─────────────────────────────────────────────────────────

function VirtualList({stations, currentStation, nowPlaying, isPlaying, favs, onPlay, onFav, onInfo}: {
  stations: any[]; currentStation: any; nowPlaying: string | null; isPlaying: boolean;
  favs: Set<string>; onPlay: (s: any) => void; onFav: (s: any) => void; onInfo: (s: any) => void;
}) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: stations.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 57,
    overscan: 10,
  });

  return (
    <div ref={parentRef} className="max-h-[600px] overflow-y-auto">
      <div style={{height: virtualizer.getTotalSize(), position: "relative"}}>
        {virtualizer.getVirtualItems().map((vItem) => {
          const s = stations[vItem.index];
          const active = currentStation?.stationuuid === s.stationuuid;
          return (
            <div key={s.stationuuid}
              style={{position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${vItem.start}px)`}}>
              <StationRow
                station={s}
                active={active}
                nowPlaying={nowPlaying}
                isPlaying={isPlaying}
                isFav={favs.has(s.stationuuid)}
                onClick={() => onPlay(s)}
                onFav={(e) => { e.stopPropagation(); onFav(s); }}
                onInfo={(e) => { e.stopPropagation(); onInfo(s); }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

type View = "map" | "list";
type Tab = "all" | "favorites";

export default function Radio() {
  const [stations, setStations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTag, setActiveTag] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("list");
  const [tab, setTab] = useState<Tab>("all");
  const [currentStation, setCurrentStation] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [flyTarget, setFlyTarget] = useState<{pos: [number, number]; zoom?: number} | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mapBounds, setMapBounds] = useState<L.LatLngBounds | null>(null);
  const [mapZoom, setMapZoom] = useState(2);
  const [regionLoading, setRegionLoading] = useState(false);
  const [regionLabel, setRegionLabel] = useState<string | null>(null);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [detailStation, setDetailStation] = useState<any>(null);
  const [similarStations, setSimilarStations] = useState<any[]>([]);
  const [countryOpen, setCountryOpen] = useState(false);

  const audioRef = useRef(new Audio());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const npAbort = useRef<AbortController | null>(null);
  const npTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const regionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCountryRef = useRef<string>("");
  const activeTagRef = useRef("");

  useEffect(() => {
    setView(window.innerWidth >= 768 ? "map" : "list");
    setFavs(loadFavs());
  }, []);

  const load = useCallback(async (tag = "", name = "") => {
    setLoading(true);
    setError(false);
    lastCountryRef.current = "";
    setRegionLabel(null);
    try {
      const data = await fetchStations(tag, name);
      setStations(data);
      if (data.length === 0) setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load("", ""); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { activeTagRef.current = activeTag; }, [activeTag]);
  useEffect(() => { audioRef.current.volume = volume; }, [volume]);
  useEffect(() => {
    const audio = audioRef.current;
    return () => { audio.pause(); stopNP(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Region fetch when zoomed in
  useEffect(() => {
    if (!mapBounds || mapZoom < 5) return;
    if (regionTimer.current) clearTimeout(regionTimer.current);
    regionTimer.current = setTimeout(async () => {
      const center = mapBounds.getCenter();
      try {
        const geo = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${center.lat.toFixed(4)}&lon=${center.lng.toFixed(4)}&format=json`,
          {headers: {"Accept-Language": "en"}}
        ).then((r) => r.json());
        const cc = (geo.address?.country_code as string)?.toUpperCase();
        if (!cc || cc === lastCountryRef.current) return;
        lastCountryRef.current = cc;
        const countryName: string = geo.address?.country || cc;
        setRegionLoading(true);
        setRegionLabel(countryName);
        const params = new URLSearchParams({
          countrycode: cc,
          limit: "5000",
          hidebroken: "true",
          order: "votes",
          reverse: "true",
          ...(activeTagRef.current && {tag: activeTagRef.current}),
        });
        for (const base of SERVERS) {
          try {
            const res = await fetch(`${base}/json/stations/search?${params}`, {headers: {"User-Agent": "MusicSpace/1.0"}});
            if (!res.ok) continue;
            const data: any[] = await res.json();
            const regional = data.filter((s) => s.url_resolved);
            setStations((prev) => {
              const seen = new Set(prev.map((s) => s.stationuuid));
              return [...prev, ...regional.filter((s) => !seen.has(s.stationuuid))];
            });
            break;
          } catch { continue; }
        }
      } catch { /* ignore */ } finally {
        setRegionLoading(false);
      }
    }, 1200);
  }, [mapBounds, mapZoom]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function toggleFav(s: any) {
    setFavs((prev) => {
      const next = new Set(prev);
      if (next.has(s.stationuuid)) next.delete(s.stationuuid);
      else next.add(s.stationuuid);
      saveFavs(next);
      return next;
    });
  }

  function openDetail(s: any) {
    setDetailStation(s);
    // Find similar: same country or first shared tag, exclude self
    const tags = (s.tags || "").split(",").filter(Boolean).map((t: string) => t.trim());
    const sim = stations.filter((x) => {
      if (x.stationuuid === s.stationuuid) return false;
      if (x.countrycode === s.countrycode) {
        const xTags = (x.tags || "").split(",").map((t: string) => t.trim());
        return tags.some((t: string) => xTags.includes(t));
      }
      return false;
    }).slice(0, 6);
    setSimilarStations(sim);
  }

  async function jumpToCountry(c: typeof COUNTRIES[number]) {
    setCountryOpen(false);
    setFlyTarget({pos: [c.lat, c.lng], zoom: c.zoom});
    setView("map");
    if (lastCountryRef.current === c.cc) return;
    lastCountryRef.current = c.cc;
    setRegionLoading(true);
    setRegionLabel(c.name);
    try {
      const regional = await fetchStations(activeTagRef.current, "", c.cc);
      setStations((prev) => {
        const seen = new Set(prev.map((s) => s.stationuuid));
        return [...prev, ...regional.filter((s) => !seen.has(s.stationuuid))];
      });
    } catch { /* ignore */ } finally {
      setRegionLoading(false);
    }
  }

  const currentIndex = currentStation
    ? stations.findIndex((s) => s.stationuuid === currentStation.stationuuid)
    : -1;

  function goToStation(index: number) {
    const s = stations[index];
    if (!s) return;
    openStation(s);
    if (hasGeo(s)) setFlyTarget({pos: [s.geo_lat, s.geo_long]});
  }

  async function handleFilter(tag: string) {
    setActiveTag(tag);
    setSearch("");
    await load(tag, "");
  }

  async function handleSearch(e?: React.FormEvent) {
    e?.preventDefault();
    await load(activeTag, search);
  }

  const mapStations = useMemo(() => stations.filter(hasGeo), [stations]);
  const favStations = useMemo(() => stations.filter((s) => favs.has(s.stationuuid)), [stations, favs]);
  const listStations = tab === "favorites" ? favStations : stations;
  const countries = useMemo(() => new Set(stations.map((s) => s.countrycode).filter(Boolean)).size, [stations]);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="max-w-5xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">World Radio</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {loading
                ? "Loading stations…"
                : regionLoading
                ? `${stations.length.toLocaleString()} stations · loading ${regionLabel}…`
                : `${stations.length.toLocaleString()} stations · ${countries} countries`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Country quick-jump */}
            <div className="relative">
              <button
                onClick={() => setCountryOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-gray-400 hover:text-white hover:border-white/20 transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253" />
                </svg>
                <span className="hidden sm:inline">Countries</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3 h-3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
              </button>
              {countryOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-[2000] w-52 bg-[#0e1017] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="max-h-64 overflow-y-auto py-1">
                    {COUNTRIES.map((c) => (
                      <button key={c.cc} onClick={() => jumpToCountry(c)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white/[0.05] transition-colors">
                        <span className="text-base leading-none">{c.flag}</span>
                        <span className="text-xs text-gray-300">{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* View toggle */}
            <div className="flex bg-white/[0.03] border border-white/[0.08] rounded-xl p-1 gap-1">
              {([["list", "List"], ["map", "Map"]] as [View, string][]).map(([v, label]) => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    view === v
                      ? "bg-green-500/15 text-green-400 border border-green-500/30"
                      : "text-gray-500 hover:text-gray-300 border border-transparent"
                  }`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600 pointer-events-none">
              <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" d="M21 21l-4.35-4.35" />
            </svg>
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search stations…"
              className="w-full bg-[#0c0e13] border border-white/[0.08] rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-green-500/40 transition-colors" />
            {search && (
              <button type="button" onClick={() => { setSearch(""); load(activeTag, ""); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-300 transition-colors">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <button type="submit" disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-green-500/[0.08] border border-green-500/25 text-green-400 text-sm font-medium hover:bg-green-500/[0.15] disabled:opacity-50 transition-colors">
            {loading
              ? <span className="w-4 h-4 border-2 border-green-400/40 border-t-green-400 rounded-full animate-spin block" />
              : "Search"}
          </button>
        </form>

        {/* Genre pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 mb-4" style={{scrollbarWidth: "none"}}>
          {GENRES.map(({label, tag}) => (
            <button key={tag} onClick={() => handleFilter(tag)} disabled={loading}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-all disabled:opacity-50 ${
                activeTag === tag
                  ? "border-green-500/50 text-green-400 bg-green-500/[0.08]"
                  : "border-white/[0.08] text-gray-500 hover:text-gray-300 hover:border-white/20"
              }`}>
              {label}
            </button>
          ))}
        </div>

        {/* ── List view ── */}
        {view === "list" && (
          <div>
            {/* Tabs: All / Favorites */}
            <div className="flex gap-1 mb-2 border-b border-white/[0.05] pb-0">
              {([["all", `All (${stations.length.toLocaleString()})`], ["favorites", `Favorites (${favStations.length})`]] as [Tab, string][]).map(([t, label]) => (
                <button key={t} onClick={() => setTab(t)}
                  className={`px-4 py-2.5 text-xs font-medium transition-colors border-b-2 -mb-px ${
                    tab === t ? "border-green-500 text-green-400" : "border-transparent text-gray-500 hover:text-gray-300"
                  }`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="bg-[#0c0e13] border border-white/[0.07] rounded-xl overflow-hidden">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                  <p className="text-xs text-gray-600">Fetching stations…</p>
                </div>
              ) : error && tab === "all" ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-10 h-10 text-gray-700">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" y1="19" x2="12" y2="23" strokeLinecap="round" />
                    <line x1="8" y1="23" x2="16" y2="23" strokeLinecap="round" />
                  </svg>
                  <p className="text-sm text-gray-500">No stations found</p>
                  <button onClick={() => load(activeTag, search)} className="text-xs text-green-400 hover:underline">Try again</button>
                </div>
              ) : listStations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 gap-2">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-8 h-8 text-gray-700">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                  </svg>
                  <p className="text-sm text-gray-500">No favorites yet</p>
                  <p className="text-xs text-gray-700">Star a station to save it here</p>
                </div>
              ) : (
                <VirtualList
                  stations={listStations}
                  currentStation={currentStation}
                  nowPlaying={nowPlaying}
                  isPlaying={isPlaying}
                  favs={favs}
                  onPlay={(s) => { openStation(s); if (hasGeo(s)) setFlyTarget({pos: [s.geo_lat, s.geo_long]}); }}
                  onFav={toggleFav}
                  onInfo={openDetail}
                />
              )}
            </div>
          </div>
        )}

        {/* ── Map view ── */}
        {view === "map" && (
          <div className="relative rounded-xl overflow-hidden border border-white/[0.08]" style={{height: "clamp(360px, 60vw, 560px)"}}>
            {loading && (
              <div className="absolute inset-0 z-[1100] flex flex-col items-center justify-center bg-black/90 gap-3">
                <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                <p className="text-xs text-gray-500">Loading stations…</p>
              </div>
            )}
            {!loading && error && (
              <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-black/80 gap-2 pointer-events-none">
                <p className="text-gray-400 text-sm">No stations found</p>
                <p className="text-gray-600 text-xs">Try a different search or filter</p>
              </div>
            )}

            <MapContainer center={[30, 10]} zoom={2} style={{height: "100%", width: "100%", background: "#060a10"}} zoomControl={true} attributionControl={false}>
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                attribution=""
                subdomains="abcd"
                maxZoom={19}
              />
              {flyTarget && <FlyTo target={flyTarget.pos} zoom={flyTarget.zoom} />}
              <MapBoundsListener onBoundsChange={setMapBounds} onZoomChange={setMapZoom} />
              <MarkerClusterGroup iconCreateFunction={createClusterIcon} maxClusterRadius={40} showCoverageOnHover={false} spiderfyOnMaxZoom>
                {mapStations.map((s) => {
                  const active = currentStation?.stationuuid === s.stationuuid && isPlaying;
                  return (
                    <Marker key={s.stationuuid} position={[s.geo_lat, s.geo_long]} icon={createMarkerIcon(active)}
                      eventHandlers={{click: () => { openStation(s); setFlyTarget({pos: [s.geo_lat, s.geo_long]}); }}}>
                      <Tooltip direction="top" offset={[0, -6]} opacity={1} className="radio-tooltip">
                        <p className="font-semibold text-white text-[12px] leading-tight">{s.name}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          {[s.country || s.countrycode, s.bitrate ? `${s.bitrate}kbps` : null].filter(Boolean).join(" · ")}
                        </p>
                        {active && nowPlaying && <p className="text-[10px] text-green-400 mt-0.5 truncate max-w-[180px]">▶ {nowPlaying}</p>}
                      </Tooltip>
                    </Marker>
                  );
                })}
              </MarkerClusterGroup>
            </MapContainer>

            {/* Region loading badge */}
            {regionLoading && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[600] flex items-center gap-2 bg-[#0c0e13]/95 border border-white/[0.08] rounded-xl px-3 py-1.5 pointer-events-none">
                <div className="w-3 h-3 border border-gray-700 border-t-green-500 rounded-full animate-spin flex-shrink-0" />
                <span className="text-[11px] text-gray-400">Loading {regionLabel} stations…</span>
              </div>
            )}

            <div className="absolute bottom-2 left-3 z-[500] text-[10px] text-gray-600 pointer-events-none select-none">
              {mapStations.length.toLocaleString()} stations on map · {stations.length.toLocaleString()} total
            </div>
          </div>
        )}
      </div>

      {/* Station detail sidebar / bottom sheet */}
      {detailStation && (
        <div className="fixed inset-0 z-[1500] flex items-end sm:items-center justify-end">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setDetailStation(null)} />
          <div className="relative z-10 w-full sm:w-[360px] sm:h-full sm:max-h-screen h-[80vh] rounded-t-2xl sm:rounded-none sm:rounded-l-2xl overflow-hidden border-t sm:border-t-0 sm:border-l border-white/[0.08] shadow-2xl">
            <StationDetail
              station={detailStation}
              isFav={favs.has(detailStation.stationuuid)}
              onFav={() => toggleFav(detailStation)}
              onPlay={(s) => { openStation(s ?? detailStation); setDetailStation(null); }}
              isPlaying={isPlaying}
              isActive={currentStation?.stationuuid === detailStation.stationuuid}
              onClose={() => setDetailStation(null)}
              similar={similarStations}
            />
          </div>
        </div>
      )}

      {/* Player */}
      <PlayerPanel
        station={currentStation} isPlaying={isPlaying} nowPlaying={nowPlaying}
        onToggle={togglePlay} onClose={closePlayer}
        onPrev={() => goToStation(currentIndex - 1)} onNext={() => goToStation(currentIndex + 1)}
        hasPrev={currentIndex > 0} hasNext={currentIndex >= 0 && currentIndex < stations.length - 1}
        volume={volume} onVolume={setVolume}
        isFav={currentStation ? favs.has(currentStation.stationuuid) : false}
        onFav={() => currentStation && toggleFav(currentStation)}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 z-[2000] bg-[#0c0e13] border border-red-500/25 px-4 py-2.5 rounded-xl text-xs text-red-400 pointer-events-none whitespace-nowrap shadow-xl">
          {toast}
        </div>
      )}

      <style>{`
        .leaflet-container { background: #060a10 !important; }
        .leaflet-control-attribution { display: none !important; }
        .leaflet-control-zoom { border: none !important; box-shadow: none !important; }
        .leaflet-control-zoom a {
          background: rgba(12,14,19,0.92) !important;
          border: 1px solid rgba(255,255,255,0.08) !important;
          color: #9ca3af !important;
          width: 30px !important; height: 30px !important; line-height: 30px !important;
          border-radius: 8px !important; margin-bottom: 4px !important;
          display: flex !important; align-items: center !important; justify-content: center !important;
          font-size: 16px !important; backdrop-filter: blur(8px) !important; transition: background 0.15s, color 0.15s !important;
        }
        .leaflet-control-zoom a:hover { background: rgba(30,35,45,0.98) !important; color: #fff !important; }
        .radio-tooltip.leaflet-tooltip {
          background: rgba(12,14,19,0.97);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 10px; padding: 8px 12px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.7); max-width: 200px;
        }
        .radio-tooltip.leaflet-tooltip::before { display: none; }
        @keyframes waveAnim { from { height: 3px; } to { height: 14px; } }
        @keyframes pingRing { 0% { transform:scale(0.6);opacity:0.8; } 100% { transform:scale(1.7);opacity:0; } }
      `}</style>
    </div>
  );
}
