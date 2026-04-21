import {useEffect, useRef, useState} from "react";
import {useAudioContext} from "~/context/AudioContext";

function fmt(s: number): string {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function AudioPreview({src}: {src: string}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const {register, unregister, requestPlay} = useAudioContext();

  useEffect(() => {
    const audio = new Audio(src);
    audioRef.current = audio;

    const onTime     = () => setCurrentTime(audio.currentTime);
    const onDuration = () => setDuration(audio.duration);
    const onEnded    = () => { setPlaying(false); setCurrentTime(0); audio.currentTime = 0; };
    const onWaiting  = () => setLoading(true);
    const onCanPlay  = () => setLoading(false);

    audio.addEventListener("timeupdate",    onTime);
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("ended",         onEnded);
    audio.addEventListener("waiting",       onWaiting);
    audio.addEventListener("canplay",       onCanPlay);

    const stop = () => { audio.pause(); setPlaying(false); };
    register(src, stop);

    return () => {
      audio.pause();
      audio.src = "";
      audio.removeEventListener("timeupdate",    onTime);
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("ended",         onEnded);
      audio.removeEventListener("waiting",       onWaiting);
      audio.removeEventListener("canplay",       onCanPlay);
      unregister(src);
    };
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      requestPlay(src);
      audio.play().catch(() => {});
      setPlaying(true);
    }
  };

  const seekToPosition = (clientX: number, rect: DOMRect) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    audio.currentTime = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * audio.duration;
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    seekToPosition(e.clientX, e.currentTarget.getBoundingClientRect());
  };

  const seekTouch = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 0) return;
    seekToPosition(e.touches[0].clientX, e.currentTarget.getBoundingClientRect());
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex items-center gap-3">
      {/* Play / Pause */}
      <button
        onClick={toggle}
        className="w-8 h-8 flex-shrink-0 rounded-full bg-green-500 hover:bg-green-400 active:scale-95
          flex items-center justify-center transition-all duration-150 shadow-[0_0_12px_rgba(74,222,128,0.3)]"
        aria-label={playing ? "Pause" : "Play"}
      >
        {loading ? (
          <svg className="w-3.5 h-3.5 animate-spin text-black" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a10 10 0 00-10 10h4z" />
          </svg>
        ) : playing ? (
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 text-black">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 text-black ml-0.5">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      {/* Progress bar */}
      <div
        className="relative flex-1 h-4 flex items-center cursor-pointer group/bar"
        onClick={seek}
        onTouchStart={seekTouch}
        onTouchMove={seekTouch}
      >
        <div className="absolute inset-x-0 h-1 rounded-full bg-white/10">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-green-500 transition-all duration-75"
            style={{width: `${progress}%`}}
          />
        </div>
        <div
          className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow
            transition-transform duration-150 pointer-events-none
            ${playing ? "scale-100" : "scale-0 group-hover/bar:scale-100"}`}
          style={{left: `calc(${progress}% - 6px)`}}
        />
      </div>

      {/* Time */}
      <span className="text-[10px] font-mono tabular-nums text-gray-600 flex-shrink-0 select-none">
        {fmt(currentTime)}
        <span className="text-gray-700"> / {fmt(duration)}</span>
      </span>
    </div>
  );
}
