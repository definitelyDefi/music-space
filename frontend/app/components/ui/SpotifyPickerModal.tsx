import {AnimatePresence, motion} from "framer-motion";
import {useEffect} from "react";

export type PickerItem = {
  id: string;
  name: string;
  image?: string;
  subtitle?: string;
  q: string;
  qType: "artist" | "track";
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  items: PickerItem[];
  loading: boolean;
  layout?: "grid" | "list";
  onSelect: (item: PickerItem) => void;
};

export default function SpotifyPickerModal({isOpen, onClose, title, items, loading, layout = "grid", onSelect}: Props) {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.15}}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            initial={{y: 24, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            exit={{y: 24, opacity: 0}}
            transition={{duration: 0.2}}
            className="w-full sm:max-w-md bg-[#0c0e13] border border-white/[0.08] border-b-0 sm:border-b rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06] flex-shrink-0">
              <p className="text-sm font-semibold text-white">{title}</p>
              <button
                onClick={onClose}
                aria-label="Close"
                className="w-7 h-7 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-3">
              {loading ? (
                <div className="flex justify-center py-12">
                  <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
                </div>
              ) : items.length === 0 ? (
                <p className="text-center text-gray-600 text-sm py-12">Nothing found</p>
              ) : layout === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { onSelect(item); onClose(); }}
                      className="group flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-center"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full aspect-square rounded-xl object-cover border border-white/[0.06] group-hover:border-green-500/30 transition-colors"
                        />
                      ) : (
                        <div className="w-full aspect-square rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center">
                          <svg viewBox="0 0 24 24" fill="currentColor" className="w-8 h-8 text-gray-700">
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                          </svg>
                        </div>
                      )}
                      <div className="min-w-0 w-full">
                        <p className="text-xs text-white font-medium truncate group-hover:text-green-400 transition-colors">
                          {item.name}
                        </p>
                        {item.subtitle && (
                          <p className="text-[10px] text-gray-600 truncate mt-0.5">{item.subtitle}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { onSelect(item); onClose(); }}
                      className="group flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] active:scale-[0.99] transition-all text-left"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-white/[0.06]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.06] flex items-center justify-center flex-shrink-0">
                          <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-gray-700">
                            <path d="M9 3v10.55A4 4 0 1 0 11 17V7h6V3H9z" />
                          </svg>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white font-medium truncate group-hover:text-green-400 transition-colors">
                          {item.name}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-gray-500 truncate mt-0.5">{item.subtitle}</p>
                        )}
                      </div>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5 text-gray-700 group-hover:text-green-400 transition-colors flex-shrink-0">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
