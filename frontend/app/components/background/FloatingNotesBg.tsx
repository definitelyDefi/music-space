import {useState, useEffect, useMemo} from "react";
import {MusicNote} from "./MusicNote";

export const FloatingNotesBackground = () => {
  const totalNotes = 200;
  const [resetKey, setResetKey] = useState(0);

  // Reset on mount
  useEffect(() => {
    setResetKey((k) => k + 1);
  }, []);

  const notes = useMemo(() => {
    return Array.from({length: totalNotes}, () => {
      const left = Math.random() * 120 - 10; // -10% to 110% → covers whole screen width
      const bottom = Math.random() * 120 - 10; // -10% to 110% → covers full height
      const duration = 25 + Math.random() * 10;
      const size = 16 + Math.random() * 16;
      const opacity = 0.5 + Math.random() * 0.3;

      return {left, bottom, duration, size, opacity};
    });
  }, [totalNotes]); // generate ONCE only

  return (
    <div
      key={resetKey} // resets animation on remount
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0 blur-[1.5px]"
    >
      {notes.map((note, i) => (
        <span
          key={i}
          className="music-note will-change-transform"
          style={{
            left: `${note.left}%`,
            bottom: `${note.bottom}%`,
            fontSize: `${note.size}px`,
            opacity: note.opacity,
            animationDuration: `${note.duration}s`,
            animationDelay: `0s`,
          }}
        >
          <MusicNote />
        </span>
      ))}
    </div>
  );
};
