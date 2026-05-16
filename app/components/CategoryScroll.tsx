"use client";

import { type Category } from "@/lib/database.types";

const categories: { id: Category | "ALL"; label: string; bg: string; text: string; icon: React.ReactNode }[] = [
  {
    id: "ALL",
    label: "Tümü",
    bg: "bg-gray-100",
    text: "text-green-700 border-2 border-gray-200",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
      </svg>
    ),
  },
  {
    id: "YEMEK",
    label: "Yemek",
    bg: "bg-red-50",
    text: "text-red-400",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" /><path d="M7 2v20" />
        <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
      </svg>
    ),
  },
  {
    id: "TEMIZLIK",
    label: "Temizlik",
    bg: "bg-green-50",
    text: "text-green-400",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z" /><path d="M8 12a4 4 0 0 1 8 0" />
      </svg>
    ),
  },
  {
    id: "ALISVERIS",
    label: "Alışveriş",
    bg: "bg-blue-50",
    text: "text-blue-400",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
      </svg>
    ),
  },
  {
    id: "COCUK",
    label: "Çocuk",
    bg: "bg-orange-50",
    text: "text-orange-400",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" />
        <path d="M12 12c-4 0-7 3-7 7v2h14v-2c0-4-3-7-7-7Z" />
      </svg>
    ),
  },
  {
    id: "DIGER",
    label: "Diğer",
    bg: "bg-gray-100",
    text: "text-gray-400",
    icon: (
      <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24">
        <circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />
      </svg>
    ),
  },
];

interface CategoryScrollProps {
  active: Category | "ALL";
  onSelect: (cat: Category | "ALL") => void;
}

export default function CategoryScroll({ active, onSelect }: CategoryScrollProps) {
  return (
    <section className="bg-white overflow-x-auto no-scrollbar py-4 px-4 flex gap-4 border-b border-gray-100">
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.id)}
          className="flex flex-col items-center gap-1 shrink-0"
        >
          <div className={`w-14 h-14 rounded-full ${cat.bg} flex items-center justify-center ${cat.text} ${active === cat.id ? "ring-2 ring-green-600" : ""}`}>
            {cat.icon}
          </div>
          <span className={`text-xs font-medium ${active === cat.id ? "text-green-800" : "text-gray-600"}`}>
            {cat.label}
          </span>
        </button>
      ))}
    </section>
  );
}
