"use client";

import { useState } from "react";
import { useFeedFilter } from "@/contexts/FeedFilterContext";

export default function AIBanner() {
  const [visible, setVisible] = useState(true);
  const {
    householdStatus,
    activeHouseholdName,
    members,
    memberCount,
    maxMembers,
    pendingJoinRequests,
  } = useFeedFilter();

  if (!visible || householdStatus !== "member") return null;

  const names = members.map((m) => m.display_name).join(" ve ");
  const pending = pendingJoinRequests.length;

  return (
    <div className="fixed bottom-20 left-4 right-4 max-w-md mx-auto bg-green-50 border border-green-100 rounded-xl p-3 shadow-sm z-40 flex items-start gap-3">
      <div className="mt-0.5 text-green-700 shrink-0">
        <svg fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-green-900 mb-0.5">
          {activeHouseholdName ?? "Ev"} · {memberCount}/{maxMembers}
        </p>
        <p className="text-[11px] leading-relaxed text-green-800">
          {memberCount >= 2
            ? `${names} birlikte ev akışını paylaşıyor.`
            : memberCount === 1
              ? "İkinci kişiyi davet koduyla ekleyebilirsin."
              : "Ev hazır."}
          {pending > 0 && ` ${pending} katılım talebi bekliyor.`}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="text-green-400 self-start text-lg leading-none shrink-0"
        aria-label="Kapat"
      >
        ×
      </button>
    </div>
  );
}
