"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import type { Profile } from "@/lib/database.types";
import { useFeedFilter } from "@/contexts/FeedFilterContext";

export default function ProfilPage() {
  const supabase = createClient();
  const router = useRouter();
  const {
    inviteCode,
    activeHouseholdId,
    activeHouseholdName,
    householdLoading,
    householdStatus,
    memberCount,
    maxMembers,
    pendingJoinRequests,
    pendingHouseholdName,
    requestHouseholdJoin,
    approveJoinRequest,
    rejectJoinRequest,
  } = useFeedFilter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [fallbackName, setFallbackName] = useState("");
  const [householdPostCount, setHouseholdPostCount] = useState(0);
  const [privatePostCount, setPrivatePostCount] = useState(0);
  const [joinCode, setJoinCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinMsg, setJoinMsg] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/giris");
        return;
      }

      const meta = user.user_metadata as { display_name?: string } | undefined;
      const fromMeta =
        typeof meta?.display_name === "string" ? meta.display_name.trim() : "";
      const fromEmail = user.email?.split("@")[0]?.trim() ?? "";
      const derived = fromMeta || fromEmail || "Kullanıcı";
      setFallbackName(derived);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabase as any;
      const { data: profileData, error: profileErr } = await db
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profileErr) console.error("Profil okuma:", profileErr);

      let row = profileData as Profile | null;
      const needsName = !row?.display_name?.trim();
      if (!row || needsName) {
        const { data: upserted, error: upErr } = await db
          .from("profiles")
          .upsert(
            { id: user.id, display_name: row?.display_name?.trim() || derived },
            { onConflict: "id" }
          )
          .select("*")
          .single();
        if (!upErr && upserted) row = upserted as Profile;
      }
      if (row) setProfile(row);

      const householdCountQuery = activeHouseholdId
        ? db
            .from("posts")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("household_id", activeHouseholdId)
            .eq("visibility", "household")
        : Promise.resolve({ count: 0, error: null });

      const privateCountQuery = db
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("visibility", "private");

      const [householdRes, privateRes] = await Promise.all([
        householdCountQuery,
        privateCountQuery,
      ]);

      if (householdRes.error) console.error("Ev paylaşım sayısı:", householdRes.error);
      if (privateRes.error) console.error("Gizli paylaşım sayısı:", privateRes.error);

      setHouseholdPostCount(householdRes.count ?? 0);
      setPrivatePostCount(privateRes.count ?? 0);
    };
    load();
  }, [supabase, router, activeHouseholdId]);

  const displayName =
    profile?.display_name?.trim() || fallbackName || "Kullanıcı";

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/giris");
  };

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setJoinMsg("Davet kodu kopyalandı.");
      setTimeout(() => setJoinMsg(""), 2000);
    } catch {
      setJoinMsg("Kopyalanamadı; kodu elle seç.");
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg("");
    const c = joinCode.trim();
    if (c.length < 4) {
      setJoinMsg("Kodu gir (en az 4 karakter).");
      return;
    }
    setJoinBusy(true);
    const res = await requestHouseholdJoin(c, displayName);
    setJoinBusy(false);
    if (!res.ok) {
      setJoinMsg(res.error ?? "Talep gönderilemedi.");
      return;
    }
    setJoinCode("");
    setJoinMsg("Katılım talebin gönderildi. Ev sahibi onaylayınca akışa erişirsin.");
    router.refresh();
  };

  const handleApprove = async (requestId: string) => {
    setActionBusyId(requestId);
    const res = await approveJoinRequest(requestId);
    setActionBusyId(null);
    if (!res.ok) setJoinMsg(res.error ?? "Onay başarısız.");
    else setJoinMsg("Üye eve eklendi.");
  };

  const handleReject = async (requestId: string) => {
    setActionBusyId(requestId);
    const res = await rejectJoinRequest(requestId);
    setActionBusyId(null);
    if (!res.ok) setJoinMsg(res.error ?? "Red başarısız.");
    else setJoinMsg("Talep reddedildi.");
  };

  const showJoinForm = householdStatus === "none";
  const showInvite =
    householdStatus === "member" && inviteCode && memberCount < maxMembers;

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      <div className="bg-white px-4 py-4 border-b border-gray-100">
        <h2 className="text-lg font-bold text-gray-800">Profil</h2>
      </div>

      <div className="p-6 flex flex-col items-center gap-4">
        <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center text-3xl font-bold text-green-800">
          {displayName.charAt(0).toUpperCase()}
        </div>
        <div className="text-center">
          <h3 className="text-xl font-bold text-gray-800">{displayName}</h3>
          <div className="text-sm text-gray-500 mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
            <span>
              <span className="font-semibold text-green-800">{householdPostCount}</span> ev akışı
            </span>
            <span className="text-gray-300">·</span>
            <span>
              <span className="font-semibold text-purple-700">{privatePostCount}</span> gizli
            </span>
          </div>
        </div>

        {householdLoading ? (
          <div className="w-full max-w-sm bg-blue-50 border border-blue-100 rounded-xl p-4 animate-pulse">
            <div className="h-3 w-20 bg-blue-100 rounded mb-2" />
            <div className="h-6 w-32 bg-blue-100 rounded" />
          </div>
        ) : householdStatus === "pending" ? (
          <div className="w-full max-w-sm bg-amber-50 border border-amber-100 rounded-xl p-4">
            <p className="text-xs font-bold text-amber-900 uppercase tracking-wide mb-1">
              Onay bekleniyor
            </p>
            <p className="text-sm text-amber-800">
              <strong>{pendingHouseholdName ?? "Ev"}</strong> evine katılım talebin gönderildi.
              Ev sahibi profilden onaylayınca akışı görebilirsin.
            </p>
          </div>
        ) : householdStatus === "member" && activeHouseholdId && activeHouseholdName ? (
          <div className="w-full max-w-sm bg-blue-50 border border-blue-100 rounded-xl p-4">
            <p className="text-xs font-bold text-blue-900 uppercase tracking-wide mb-1">Evim</p>
            <p className="text-lg font-bold text-blue-800">{activeHouseholdName}</p>
            <p className="text-xs text-blue-600 mt-1">
              {memberCount}/{maxMembers} kişi · İkiniz de ev yöneticisisiniz
            </p>
          </div>
        ) : null}

        {pendingJoinRequests.length > 0 && (
          <div className="w-full max-w-sm bg-white border border-amber-200 rounded-xl p-4 flex flex-col gap-3">
            <p className="text-sm font-semibold text-gray-800">Katılım talepleri</p>
            <ul className="flex flex-col gap-2">
              {pendingJoinRequests.map((req) => (
                <li
                  key={req.id}
                  className="flex items-center justify-between gap-2 border border-gray-100 rounded-lg px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-800">{req.display_name}</p>
                    <p className="text-[10px] text-gray-400">
                      {new Date(req.created_at).toLocaleString("tr-TR")}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={() => void handleApprove(req.id)}
                      className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-green-800 text-white disabled:opacity-50"
                    >
                      Onayla
                    </button>
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={() => void handleReject(req.id)}
                      className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 disabled:opacity-50"
                    >
                      Red
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {showInvite && (
          <div className="w-full max-w-sm bg-green-50 border border-green-100 rounded-xl p-4">
            <p className="text-xs font-bold text-green-900 uppercase tracking-wide mb-1">
              Aile davet kodu
            </p>
            <p className="text-2xl font-mono font-bold text-green-800 tracking-widest text-center py-2">
              {inviteCode}
            </p>
            <p className="text-[11px] text-green-800 leading-relaxed mb-3">
              Eş veya aile üyesi kayıtta bu kodu ve profildeki adını girer; sen onaylarsın.
            </p>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full py-2 rounded-lg bg-green-800 text-white text-sm font-semibold"
            >
              Kodu kopyala
            </button>
          </div>
        )}

        {showJoinForm && (
          <form
            onSubmit={handleJoinSubmit}
            className="w-full max-w-sm bg-white border border-gray-200 rounded-xl p-4 flex flex-col gap-3"
          >
            <p className="text-sm font-semibold text-gray-800">Bir eve katıl</p>
            <p className="text-xs text-gray-500">
              Davet kodunu gir. İsim olarak <strong>{displayName}</strong> kullanılacak.
            </p>
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Davet kodu"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono uppercase tracking-wide"
              maxLength={12}
            />
            <button
              type="submit"
              disabled={joinBusy}
              className="w-full py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold disabled:opacity-50"
            >
              {joinBusy ? "Gönderiliyor..." : "Katılım talebi gönder"}
            </button>
          </form>
        )}

        {joinMsg && (
          <p
            className={`text-xs max-w-sm text-center ${
              joinMsg.includes("kopyalandı") ||
              joinMsg.includes("eklendi") ||
              joinMsg.includes("gönderildi")
                ? "text-green-700"
                : "text-red-600"
            }`}
          >
            {joinMsg}
          </p>
        )}

        <button
          onClick={handleLogout}
          className="mt-2 w-full max-w-xs bg-red-50 text-red-600 py-3 rounded-xl font-semibold text-sm border border-red-100 hover:bg-red-100 transition-colors"
        >
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}
