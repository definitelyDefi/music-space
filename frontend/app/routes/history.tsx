import type {Route} from "./+types/home";
import {useNavigate} from "react-router-dom";
import useSearchHistory from "~/hooks/useSearchHistory";
import PageWrapper from "~/components/ui/PageWrapper";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "Search History | Music Space"},
    {name: "description", content: "Browse your recent music searches and pick up where you left off."},
    {name: "robots", content: "noindex"},
  ];
}

const formatTimeAgo = (timestamp: number): string => {
  const rtf = new Intl.RelativeTimeFormat("en", {numeric: "auto"});
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return rtf.format(-seconds, "second");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return rtf.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return rtf.format(-hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 30) return rtf.format(-days, "day");
  const months = Math.floor(days / 30);
  if (months < 12) return rtf.format(-months, "month");
  return rtf.format(-Math.floor(months / 12), "year");
};

export default function SearchHistoryPage() {
  const {history, clearHistory} = useSearchHistory();
  const navigate = useNavigate();

  const handleSearchClick = (term: string) => {
    const cleaned = term.trim();
    const type = cleaned.includes(" - ") ? "track" : "artist";
    navigate(`/recommendations?q=${encodeURIComponent(cleaned)}&type=${type}`);
  };

  return (
    <PageWrapper>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-lg sm:text-2xl font-bold text-white">
          Search <span className="text-green-400">History</span>
        </h1>
        {history.length > 0 && (
          <button
            onClick={clearHistory}
            className="text-xs text-gray-500 hover:text-red-400 transition-colors border border-white/[0.06] hover:border-red-500/30 px-3 py-1.5 rounded-xl"
          >
            Clear all
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-gray-600">
              <circle cx="11" cy="11" r="8" /><path strokeLinecap="round" d="m21 21-4.35-4.35" />
            </svg>
          </div>
          <p className="text-gray-400 text-sm font-medium">No search history yet</p>
          <p className="text-gray-600 text-xs">Your recent searches will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {history.map((item, i) => {
            const isTrack = item.term.includes(" - ");
            return (
              <button
                key={i}
                onClick={() => handleSearchClick(item.term)}
                className="group flex items-center justify-between bg-[#0c0e13] hover:bg-white/[0.05] border border-white/[0.06] hover:border-white/[0.12] transition-all px-4 py-3 rounded-xl text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-gray-700 group-hover:text-gray-500 transition-colors flex-shrink-0">
                    {isTrack ? (
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                        <circle cx="12" cy="8" r="4" /><path strokeLinecap="round" d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                      </svg>
                    )}
                  </span>
                  <span className="text-white text-sm truncate">{item.term}</span>
                </div>
                <span className="text-[11px] text-gray-600 flex-shrink-0 ml-4">{formatTimeAgo(item.timestamp)}</span>
              </button>
            );
          })}
        </div>
      )}
    </PageWrapper>
  );
}
