"use client";

import { usePathname, useRouter } from "next/navigation";

export default function BottomNav() {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (path: string) =>
    path === "/" ? pathname === "/" : pathname.startsWith(path);

  return (
    <footer className="bg-white border-t border-gray-100 px-6 py-2 pb-6 fixed bottom-0 left-0 right-0 max-w-md mx-auto z-50">
      <div className="flex justify-around items-center max-w-md mx-auto">
        <button
          onClick={() => router.push("/")}
          className={`flex flex-col items-center gap-1 ${isActive("/") && !isActive("/paylas") ? "text-green-800" : "text-gray-400"}`}
        >
          <svg fill="currentColor" height="22" viewBox="0 0 24 24" width="22">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          <span className="text-[10px] font-bold">Ana Sayfa</span>
        </button>

        <button
          onClick={() => router.push("/paylas")}
          className={`flex flex-col items-center gap-1 text-gray-400 ${isActive("/paylas") ? "text-green-800" : ""}`}
        >
          <div className="w-10 h-10 bg-green-700 rounded-full flex items-center justify-center text-white -mt-5 shadow-lg">
            <svg fill="none" height="24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24" width="24" aria-hidden>
              <path d="M5 12h14" /><path d="M12 5v14" />
            </svg>
          </div>
          <span className="text-[10px]">Paylaş</span>
        </button>

        <button type="button" className="flex flex-col items-center gap-1 text-gray-400">
          <svg fill="none" height="22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="22">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          <span className="text-[10px]">Bildirimler</span>
        </button>

        <button
          onClick={() => router.push("/profil")}
          className={`flex flex-col items-center gap-1 ${isActive("/profil") ? "text-green-800" : "text-gray-400"}`}
        >
          <svg fill="none" height="22" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="22">
            <circle cx="12" cy="8" r="5" />
            <path d="M20 21a8 8 0 0 0-16 0" />
          </svg>
          <span className="text-[10px]">Profil</span>
        </button>
      </div>
    </footer>
  );
}
