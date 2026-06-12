import {Link, useLocation} from "react-router-dom";
import {useState, useEffect, useRef} from "react";
import {useSettings} from "~/context/SettingsContext";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";
import SpotifyConnectModal from "~/components/ui/SpotifyConnectModal";

const NAV = [
  {
    to: "/",
    label: "Discover",
    match: ["/", "/recommendations", "/track", "/artist"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <circle cx="11" cy="11" r="8" strokeLinecap="round" strokeLinejoin="round" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35" />
      </svg>
    ),
  },
  {
    to: "/charts",
    label: "Charts",
    match: ["/charts"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 18l4-8 4 4 4-6 4 10" />
      </svg>
    ),
  },
  {
    to: "/feeling-lucky",
    label: "Feeling Lucky",
    match: ["/feeling-lucky"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    ),
  },
  {
    to: "/radio",
    label: "Radio",
    match: ["/radio"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" strokeLinecap="round" />
        <line x1="8" y1="23" x2="16" y2="23" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    to: "/history",
    label: "History",
    match: ["/history"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    to: "/about",
    label: "About",
    match: ["/about"],
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4M12 8h.01" />
      </svg>
    ),
  },
];

function SpotifyButton() {
  const {isConnected, user, login, logout} = useSpotifyAuth();
  const [dropOpen, setDropOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropOpen) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setDropOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [dropOpen]);

  if (!isConnected) {
    return (
      <>
        <button
          onClick={() => setConnectOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-green-500/30
            bg-green-500/[0.07] hover:bg-green-500/[0.14] text-green-400
            transition-all duration-200 text-xs font-medium"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 flex-shrink-0">
            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
          </svg>
          <span className="hidden sm:inline">Connect</span>
        </button>
        <SpotifyConnectModal
          isOpen={connectOpen}
          onClose={() => setConnectOpen(false)}
          onConnect={() => { setConnectOpen(false); login(); }}
        />
      </>
    );
  }

  const initials = user?.display_name?.slice(0, 2).toUpperCase() ?? "SP";
  const avatar = user?.images?.[0]?.url;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setDropOpen((v) => !v)}
        className="flex items-center gap-1.5 px-2 py-1 rounded-xl border border-green-500/25
          bg-green-500/[0.07] hover:bg-green-500/[0.12] transition-all duration-200"
        aria-label="Spotify account"
      >
        {avatar ? (
          <img src={avatar} alt="" className="w-5 h-5 rounded-full object-cover" />
        ) : (
          <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center text-[9px] font-bold text-green-400">
            {initials}
          </div>
        )}
        <span className="hidden sm:block text-xs text-green-400 font-medium max-w-[80px] truncate">
          {user?.display_name}
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3 h-3 text-green-400/60">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {dropOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-48 bg-[#0c0e13] border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden z-50">
          <div className="px-3 py-2.5 border-b border-white/[0.06]">
            <p className="text-xs text-white font-medium truncate">{user?.display_name}</p>
            <p className="text-[11px] text-gray-600 mt-0.5">Connected to Spotify</p>
          </div>
          <Link
            to="/library"
            onClick={() => setDropOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
            My Library
          </Link>
          <Link
            to="/stats"
            onClick={() => setDropOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            My Stats
          </Link>
          <div className="border-t border-white/[0.06]" />
          <button
            onClick={() => { logout(); setDropOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-gray-400 hover:text-red-400 hover:bg-red-500/[0.05] transition-colors"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const {openSettings} = useSettings();
  const {isConnected} = useSpotifyAuth();

  const isActive = (match: string[]) =>
    match.some((p) => (p === "/" ? location.pathname === "/" : location.pathname.startsWith(p)));

  // Close menu on route change
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Lock body scroll when menu is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <header className="bg-black border-b border-white/[0.08] px-4 py-3 shadow-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="white" className="flex-shrink-0 group-hover:opacity-80 transition-opacity">
              <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z"/>
            </svg>
            <span className="text-white font-bold text-lg tracking-tight group-hover:text-green-400 transition-colors">
              Music Space
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm">
            {NAV.map(({to, label, match}) => (
              <Link
                key={to}
                to={to}
                className={`transition-colors ${isActive(match) ? "text-green-400" : "text-gray-400 hover:text-green-300"}`}
              >
                {label}
              </Link>
            ))}
            {isConnected && (
              <>
                <Link
                  to="/library"
                  className={`transition-colors ${location.pathname.startsWith("/library") || location.pathname.startsWith("/playlist") ? "text-green-400" : "text-gray-400 hover:text-green-300"}`}
                >
                  Library
                </Link>
                <Link
                  to="/stats"
                  className={`transition-colors ${location.pathname === "/stats" ? "text-green-400" : "text-gray-400 hover:text-green-300"}`}
                >
                  Stats
                </Link>
              </>
            )}
          </nav>

          {/* Right side: spotify + settings + mobile burger */}
          <div className="flex items-center gap-2">
            <SpotifyButton />
            {location.pathname !== "/radio" && <button
              onClick={openSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/[0.08]
                bg-white/[0.03] hover:bg-white/[0.06] text-gray-400 hover:text-green-400
                transition-all duration-200 text-xs font-medium"
              aria-label="Open settings"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-3.5 h-3.5 flex-shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="hidden sm:inline">Settings</span>
            </button>}

            {/* Mobile burger */}
            <button
              onClick={() => setOpen(true)}
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-gray-300 hover:text-white transition-all"
              aria-label="Open menu"
            >
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu overlay */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          {/* Panel — slides in from right */}
          <div className="absolute top-0 right-0 h-full w-72 max-w-[85vw] bg-[#090b0f] border-l border-white/[0.08] shadow-2xl flex flex-col"
            style={{animation: "slideInRight 0.22s cubic-bezier(0.32,0.72,0,1)"}}
          >
            {/* Panel header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="white" className="flex-shrink-0 opacity-80">
                  <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z"/>
                </svg>
                <span className="text-white font-semibold text-sm tracking-tight">Music Space</span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Close menu"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Nav items */}
            <nav className="flex flex-col gap-1 px-3 py-4 flex-1 overflow-y-auto">
              {NAV.map(({to, label, match, icon}) => {
                const active = isActive(match);
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                      active
                        ? "bg-green-500/[0.10] border border-green-500/25 text-green-400"
                        : "text-gray-400 hover:text-white hover:bg-white/[0.05] border border-transparent"
                    }`}
                  >
                    <span className={active ? "text-green-400" : "text-gray-600"}>{icon}</span>
                    {label}
                  </Link>
                );
              })}
              {isConnected && (
                <>
                  {[
                    {
                      to: "/library",
                      label: "Library",
                      active: location.pathname.startsWith("/library") || location.pathname.startsWith("/playlist"),
                      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />,
                    },
                    {
                      to: "/stats",
                      label: "My Stats",
                      active: location.pathname === "/stats",
                      icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
                    },
                  ].map(({to, label, active, icon}) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                        active
                          ? "bg-green-500/[0.10] border border-green-500/25 text-green-400"
                          : "text-gray-400 hover:text-white hover:bg-white/[0.05] border border-transparent"
                      }`}
                    >
                      <span className={active ? "text-green-400" : "text-gray-600"}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0">
                          {icon}
                        </svg>
                      </span>
                      {label}
                    </Link>
                  ))}
                </>
              )}
            </nav>

            {/* Settings at the bottom */}
            {location.pathname !== "/radio" && <div className="px-3 pb-6 border-t border-white/[0.06] pt-3">
              <button
                onClick={() => { setOpen(false); openSettings(); }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium border border-white/[0.08] bg-white/[0.03] text-gray-400 hover:text-white hover:bg-white/[0.06] transition-all"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-5 h-5 flex-shrink-0 text-gray-600">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Recommendation Settings
              </button>
            </div>}
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
