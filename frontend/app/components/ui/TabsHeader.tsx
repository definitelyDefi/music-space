type TabsHeaderProps = {
  active: boolean;
  onSwitch: (active: boolean) => void;
};

export default function TabsHeader({active, onSwitch}: TabsHeaderProps) {
  return (
    <div className="flex gap-1 mb-6 bg-white/[0.03] border border-white/[0.06] rounded-xl p-1">
      <button
        onClick={() => onSwitch(false)}
        className={`flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
          !active
            ? "bg-green-500/10 border border-green-500/30 text-green-400"
            : "text-gray-500 hover:text-gray-300 border border-transparent"
        }`}
      >
        Tracks
      </button>
      <button
        onClick={() => onSwitch(true)}
        className={`flex-1 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
          active
            ? "bg-green-500/10 border border-green-500/30 text-green-400"
            : "text-gray-500 hover:text-gray-300 border border-transparent"
        }`}
      >
        Similar Artists
      </button>
    </div>
  );
}
