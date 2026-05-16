"use client";

const tabs = ["Akış", "Görevler", "Takvim", "Alışveriş"] as const;
export type MainTab = (typeof tabs)[number];

interface MainTabsProps {
  active: MainTab;
  onSelect: (tab: MainTab) => void;
}

export default function MainTabs({ active, onSelect }: MainTabsProps) {
  return (
    <nav className="bg-white px-4 py-3 flex justify-between items-center text-sm font-medium text-gray-400 border-b border-gray-100">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          onClick={() => onSelect(tab)}
          className={`relative flex flex-col items-center gap-0.5 min-w-0 ${active === tab ? "text-green-800 active-tab-indicator" : ""}`}
        >
          <span>{tab}</span>
          {tab !== "Akış" && (
            <span className="text-[9px] font-semibold uppercase tracking-wide text-amber-600/90 leading-none">
              yakında
            </span>
          )}
        </button>
      ))}
      <button
        type="button"
        disabled
        title="Yakında aktif olacak"
        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-green-50 to-purple-50 border border-green-200/50 shadow-sm ml-2 opacity-50 cursor-not-allowed shrink-0"
      >
        <span className="material-symbols-outlined text-[14px] text-green-700" style={{ fontVariationSettings: "'FILL' 1" }}>
          auto_awesome
        </span>
        <span className="text-[11px] font-bold bg-gradient-to-r from-green-800 to-purple-800 bg-clip-text text-transparent">
          AI Özet
        </span>
      </button>
    </nav>
  );
}