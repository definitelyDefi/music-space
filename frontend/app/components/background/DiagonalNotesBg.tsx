import {useMemo} from "react";
import {MusicNote} from "./MusicNote";

// Grid config
const COLS = 12;
const ROWS = 8;
const DURATION_BASE = 18;
const DURATION_VARIANCE = 8;

export const DiagonalNotesBackground = () => {
  const notes = useMemo(() => {
    return Array.from({length: COLS * ROWS}, (_, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);

      // Evenly space across grid with slight jitter so it doesn't look robotic
      const left = (col / COLS) * 110 - 5 + (Math.random() * 8 - 4);
      const top = (row / ROWS) * 110 - 5 + (Math.random() * 8 - 4);

      // Stagger delay so the whole grid doesn't move in unison
      const delay = -(Math.random() * DURATION_BASE); // negative = already mid-animation
      const duration = DURATION_BASE + Math.random() * DURATION_VARIANCE;
      const size = 13 + Math.random() * 12;
      const opacity = 0.18 + Math.random() * 0.22;

      return {left, top, delay, duration, size, opacity};
    });
  }, []);

  return (
    <>
      <style>{`
        @keyframes floatDiagonal {
          0% {
            transform: translate(0, 0) rotate(-8deg);
          }
          100% {
            /* Move up-right diagonally — one full "cell" worth of distance */
            transform: translate(9vw, -11vh) rotate(8deg);
          }
        }
        .float-note {
          position: absolute;
          will-change: transform;
          animation-name: floatDiagonal;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          /* Each note loops seamlessly: when it exits top-right, it wraps back */
        }
      `}</style>

      <div className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-0 blur-[1px]">
        {notes.map((note, i) => (
          <span
            key={i}
            className="float-note"
            style={{
              left: `${note.left}%`,
              top: `${note.top}%`,
              fontSize: `${note.size}px`,
              opacity: note.opacity,
              animationDuration: `${note.duration}s`,
              animationDelay: `${note.delay}s`,
            }}
          >
            <MusicNote />
          </span>
        ))}
      </div>
    </>
  );
};
