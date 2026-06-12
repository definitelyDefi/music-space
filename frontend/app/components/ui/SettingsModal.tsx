import {Dialog, DialogTitle, DialogPanel} from "@headlessui/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import {HelpCircle} from "lucide-react";
import {useSettings} from "~/context/SettingsContext";
import {useSpotifyAuth} from "~/context/SpotifyAuthContext";

function Info({text}: {text: string}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        className="inline-flex items-center justify-center align-middle leading-none cursor-help text-gray-600 hover:text-gray-400 transition-colors"
        aria-label={text}
      >
        <HelpCircle size={13} />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="top"
          sideOffset={6}
          className="z-[9999] rounded-xl bg-[#0c0e13] border border-white/[0.08] px-3 py-2 text-xs text-gray-300 shadow-2xl"
        >
          <span className="block max-w-[220px] leading-relaxed">{text}</span>
          <Tooltip.Arrow className="fill-[#0c0e13]" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function Toggle({checked, onChange}: {checked: boolean; onChange: (v: boolean) => void}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 flex-shrink-0 ${
        checked ? "bg-green-500" : "bg-white/[0.10]"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

function Row({label, info, children}: {label: string; info: string; children: React.ReactNode}) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0">
      <span className="flex items-center gap-1.5 text-sm text-gray-300 pr-4">
        {label}
        <Info text={info} />
      </span>
      {children}
    </div>
  );
}

const DECADES = [
  {label: "All time", value: null},
  {label: "70s", value: "1970"},
  {label: "80s", value: "1980"},
  {label: "90s", value: "1990"},
  {label: "00s", value: "2000"},
  {label: "10s", value: "2010"},
  {label: "20s", value: "2020"},
];

export default function SettingsModal() {
  const {
    isOpen, closeSettings,
    shuffle, setShuffle,
    includeOriginal, setIncludeOriginal,
    depth, setDepth,
    newReleasesOnly, setNewReleasesOnly,
    decade, setDecade,
    undergroundOnly, setUndergroundOnly,
    hideSaved, setHideSaved,
  } = useSettings();
  const {isConnected} = useSpotifyAuth();

  const conflicting = undergroundOnly && newReleasesOnly && !decade;

  return (
    <Tooltip.Provider delayDuration={200}>
      <Dialog open={isOpen} onClose={closeSettings} className="relative z-50">
        {/* Backdrop */}
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" />

        {/* Sheet — slides up from bottom on mobile, centered on desktop */}
        <div className="fixed inset-x-0 bottom-0 sm:inset-0 flex sm:items-center sm:justify-center sm:p-4">
          <DialogPanel className="
            w-full sm:max-w-[380px]
            bg-[#0a0c10] border border-white/[0.08]
            rounded-t-2xl sm:rounded-2xl
            shadow-2xl text-white
            max-h-[88svh] sm:max-h-[90vh]
            flex flex-col
          ">
            {/* Drag handle (mobile only) */}
            <div className="flex justify-center pt-3 pb-1 sm:hidden flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/[0.12]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] flex-shrink-0">
              <DialogTitle className="text-sm font-semibold text-white flex items-center gap-2">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-4 h-4 text-green-400 flex-shrink-0">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Recommendation Settings
              </DialogTitle>
              <button
                onClick={closeSettings}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-colors flex-shrink-0"
                aria-label="Close"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1 px-5 pb-safe">

              {/* Conflicting settings warning */}
              {conflicting && (
                <div className="mt-4 flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/25">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  <p className="text-xs text-amber-300 leading-relaxed">
                    Underground + New releases is a very narrow combination — few tracks will match. Results may time out.
                  </p>
                </div>
              )}

              <div className="mt-2">
                <Row label="Shuffle" info="Randomize the order of recommendations so you discover different tracks each time">
                  <Toggle checked={shuffle} onChange={setShuffle} />
                </Row>

                <Row label="Include original artist" info="Show tracks from the seed artist alongside recommendations from similar artists">
                  <Toggle checked={includeOriginal} onChange={setIncludeOriginal} />
                </Row>

                <Row label="Underground only" info="Show only obscure, low-popularity tracks (Spotify popularity ≤ 35). Deezer and Last.fm tracks always pass through.">
                  <Toggle checked={undergroundOnly} onChange={setUndergroundOnly} />
                </Row>

                {isConnected && (
                  <Row label="Hide saved tracks" info="Filter out tracks already in your Spotify liked songs so you only see new discoveries. Checks your last 200 saved tracks.">
                    <Toggle checked={hideSaved} onChange={setHideSaved} />
                  </Row>
                )}

                <Row label="New releases only" info="Limit results to tracks released within the last 3 years — ignored if a decade is selected below">
                  <Toggle
                    checked={newReleasesOnly && !decade}
                    onChange={(v) => {
                      setNewReleasesOnly(v);
                      if (v) setDecade(null);
                    }}
                  />
                </Row>

                {/* Decade picker */}
                <div className="py-3 border-b border-white/[0.04]">
                  <div className="flex items-center gap-1.5 mb-3">
                    <span className="text-sm text-gray-300">Decade filter</span>
                    <Info text="Show only tracks from a specific decade. Selecting a decade overrides New releases only." />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DECADES.map(({label, value}) => {
                      const active = decade === value;
                      return (
                        <button
                          key={label}
                          onClick={() => {
                            setDecade(active ? null : value);
                            if (value !== null) setNewReleasesOnly(false);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-150 ${
                            active
                              ? "bg-green-500/15 border-green-500/40 text-green-400"
                              : "bg-white/[0.03] border-white/[0.08] text-gray-400 hover:border-white/[0.15] hover:text-gray-200"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Discovery depth */}
                <div className="py-3">
                  <div className="flex items-center justify-between mb-3">
                    <span className="flex items-center gap-1.5 text-sm text-gray-300">
                      Discovery depth
                      <Info text="How many hops away from the seed artist to explore. Higher = more diverse but slower and may time out with strict filters." />
                    </span>
                    <span className="text-xs font-medium text-green-400 bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full">
                      {depth === 1 ? "Close" : depth === 2 ? "Wider" : "Deep"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    className="w-full accent-green-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-600 mt-1.5">
                    <span>Close</span>
                    <span>Wider</span>
                    <span>Deep</span>
                  </div>
                </div>
              </div>

              <p className="py-4 text-[11px] text-gray-600 text-center">
                Changes apply to the next search
              </p>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </Tooltip.Provider>
  );
}
