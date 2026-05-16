"use client";

import Image from "next/image";
import { useFeedFilter } from "@/contexts/FeedFilterContext";

export default function Header() {
  const {
    members,
    selectedAuthorIds,
    toggleAuthor,
    clearAuthors,
    loadingMembers,
    hasActiveFilter,
    feedViewMode,
    setFeedViewMode,
  } = useFeedFilter();

  return (
    <header className="bg-white px-4 pt-4 pb-2 flex items-center justify-between sticky top-0 z-50 border-b border-gray-100 gap-2">
      <div className="flex items-center gap-2 shrink-0">
        <div className="text-green-800">
          <svg
            fill="none"
            height="28"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="28"
          >
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
            <path d="M12 15c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-green-900 tracking-tight">HOMINST</h1>
      </div>

      <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
        <div className="flex flex-col items-end gap-1.5 min-w-0">
          <div className="flex gap-1 bg-gray-100 rounded-full p-0.5 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setFeedViewMode("household")}
              className={`px-3 py-1 rounded-full transition-all ${
                feedViewMode === "household"
                  ? "bg-white text-green-800 shadow-sm"
                  : "text-gray-400"
              }`}
            >
              🏠 Ev
            </button>
            <button
              type="button"
              onClick={() => {
                clearAuthors();
                setFeedViewMode("private");
              }}
              className={`px-3 py-1 rounded-full transition-all ${
                feedViewMode === "private"
                  ? "bg-white text-purple-800 shadow-sm"
                  : "text-gray-400"
              }`}
            >
              🔒 Ben
            </button>
          </div>
          {!loadingMembers && members.length > 0 && feedViewMode === "household" && (
          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar py-0.5">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearAuthors}
                className="shrink-0 text-[10px] font-bold text-green-800 bg-green-50 border border-green-200 rounded-full px-2 py-1 mr-0.5"
              >
                Tümü
              </button>
            )}
            {members.map((m) => {
              const selected = selectedAuthorIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleAuthor(m.id)}
                  title={
                    selected
                      ? `${m.display_name} — filtreyi kaldır`
                      : `${m.display_name} — yalnızca bu kişi`
                  }
                  className={`shrink-0 relative rounded-full border-2 transition-transform active:scale-95 ${
                    selected
                      ? "border-green-700 ring-2 ring-green-400 ring-offset-1"
                      : "border-white opacity-90 hover:opacity-100"
                  }`}
                >
                  {m.avatar_url ? (
                    <span className="relative block w-9 h-9 rounded-full overflow-hidden bg-gray-100">
                      <Image
                        src={m.avatar_url}
                        alt=""
                        width={36}
                        height={36}
                        className="object-cover w-full h-full"
                        unoptimized
                      />
                    </span>
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center text-xs font-bold text-green-800">
                      {m.display_name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          )}
        </div>
        <button type="button" className="relative p-1 shrink-0">
          <svg
            className="text-gray-600"
            fill="none"
            height="24"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="24"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </button>
      </div>
    </header>
  );
}
