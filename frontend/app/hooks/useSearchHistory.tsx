import {useState, useEffect} from "react";

const HISTORY_KEY = "search_history";
const MAX_HISTORY = 20;

type HistoryItem = {
  term: string;
  timestamp: number;
};

export default function useSearchHistory() {
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem(HISTORY_KEY);
    if (stored) {
      try {
        setHistory(JSON.parse(stored));
      } catch {
        localStorage.removeItem(HISTORY_KEY);
      }
    }
  }, []);

  const saveToStorage = (newHistory: HistoryItem[]) => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  };

  const addSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;

    setHistory((prev) => {
      const updated: HistoryItem[] = [{term: trimmed, timestamp: Date.now()}, ...prev]
        .filter((item, index, self) => index === self.findIndex((t) => t.term === item.term))
        .slice(0, MAX_HISTORY);

      saveToStorage(updated);
      return updated;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  };

  return {
    history,
    addSearch,
    clearHistory,
  };
}
