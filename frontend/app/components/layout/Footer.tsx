import {Link} from "react-router-dom";

const PAGES = [
  {to: "/", label: "Discover"},
  {to: "/charts", label: "Charts"},
  {to: "/radio", label: "Radio"},
  {to: "/feeling-lucky", label: "Feeling Lucky"},
  {to: "/history", label: "History"},
  {to: "/about", label: "About"},
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-black/60 backdrop-blur-sm mt-16 pb-safe">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col sm:flex-row justify-between gap-8">
          {/* Brand */}
          <div className="flex flex-col gap-3 max-w-xs">
            <Link to="/" className="flex items-center gap-2 group w-fit">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white" className="group-hover:opacity-70 transition-opacity">
                <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z"/>
              </svg>
              <span className="text-white font-bold text-base tracking-tight group-hover:text-green-400 transition-colors">
                Music Space
              </span>
            </Link>
            <p className="text-xs text-gray-600 leading-relaxed">
              Real-time music discovery powered by Spotify, Deezer, Last.fm, and Discogs.
            </p>
            <div className="flex gap-2 mt-1">
              <a
                href="https://github.com/denisbeliy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-white/[0.08] text-gray-400 hover:text-white hover:border-white/20 transition-all"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
                </svg>
                GitHub
              </a>
              <a
                href="https://buymeacoffee.com/denisbeliy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-yellow-500/20 text-yellow-500/70 hover:text-yellow-400 hover:border-yellow-500/40 transition-all"
              >
                ☕ Buy me a coffee
              </a>
            </div>
          </div>

          {/* Nav links */}
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-1">Pages</p>
            {PAGES.map(({to, label}) => (
              <Link
                key={to}
                to={to}
                className="text-xs text-gray-500 hover:text-gray-200 transition-colors w-fit"
              >
                {label}
              </Link>
            ))}
          </div>

          {/* Powered by */}
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-1">Powered by</p>
            {[
              {name: "Spotify", color: "text-green-500/70", href: "https://spotify.com"},
              {name: "Last.fm", color: "text-red-500/70", href: "https://last.fm"},
              {name: "Deezer", color: "text-blue-500/70", href: "https://deezer.com"},
              {name: "Discogs", color: "text-yellow-500/70", href: "https://discogs.com"},
            ].map(({name, color, href}) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-xs ${color} hover:opacity-100 opacity-80 transition-opacity w-fit`}
              >
                {name}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/[0.04] flex flex-col sm:flex-row justify-between items-center gap-2">
          <p className="text-[11px] text-gray-700">
            &copy; {new Date().getFullYear()} Music Space. Built with love for music.
          </p>
          <p className="text-[11px] text-gray-700">
            Not affiliated with Spotify, Last.fm, Deezer, or Discogs.
          </p>
        </div>
      </div>
    </footer>
  );
}
