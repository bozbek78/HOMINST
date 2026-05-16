"use client";

interface FeedSectionHeaderProps {
  label: string;
  showTopRule?: boolean;
}

export default function FeedSectionHeader({ label, showTopRule }: FeedSectionHeaderProps) {
  return (
    <div className="px-4 pt-4 pb-1">
      {showTopRule && <div className="border-t border-gray-200 mb-3" aria-hidden />}
      <div className="flex items-center gap-3">
        <span className="text-[11px] font-bold tracking-wider text-green-900 uppercase shrink-0">
          {label}
        </span>
        <div className="flex-1 h-px bg-gray-200" aria-hidden />
      </div>
    </div>
  );
}
