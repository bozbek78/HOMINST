"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase-client";
import { householdErrorMessage } from "@/lib/household-errors";
import type { Profile } from "@/lib/database.types";

export type FeedViewMode = "household" | "private";

export type HouseholdStatus = "loading" | "none" | "pending" | "member";

export type PendingJoinRequest = {
  id: string;
  user_id: string;
  display_name: string;
  created_at: string;
};

type RpcResult = { ok?: boolean; error?: string; household_id?: string; status?: string };

type FeedFilterContextValue = {
  members: Profile[];
  selectedAuthorIds: string[];
  toggleAuthor: (id: string) => void;
  clearAuthors: () => void;
  loadingMembers: boolean;
  hasActiveFilter: boolean;
  activeHouseholdId: string | null;
  activeHouseholdName: string | null;
  inviteCode: string | null;
  householdStatus: HouseholdStatus;
  memberCount: number;
  maxMembers: number;
  pendingJoinRequests: PendingJoinRequest[];
  pendingHouseholdName: string | null;
  householdLoading: boolean;
  refreshHousehold: () => Promise<void>;
  requestHouseholdJoin: (code: string, displayName: string) => Promise<{ ok: boolean; error?: string }>;
  approveJoinRequest: (requestId: string) => Promise<{ ok: boolean; error?: string }>;
  rejectJoinRequest: (requestId: string) => Promise<{ ok: boolean; error?: string }>;
  feedViewMode: FeedViewMode;
  setFeedViewMode: (mode: FeedViewMode) => void;
};

const FeedFilterContext = createContext<FeedFilterContextValue | null>(null);

export function FeedFilterProvider({ children }: { children: ReactNode }) {
  const [members, setMembers] = useState<Profile[]>([]);
  const [selectedAuthorIds, setSelectedAuthorIds] = useState<string[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [activeHouseholdId, setActiveHouseholdId] = useState<string | null>(null);
  const [activeHouseholdName, setActiveHouseholdName] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [householdStatus, setHouseholdStatus] = useState<HouseholdStatus>("loading");
  const [memberCount, setMemberCount] = useState(0);
  const [maxMembers, setMaxMembers] = useState(2);
  const [pendingJoinRequests, setPendingJoinRequests] = useState<PendingJoinRequest[]>([]);
  const [pendingHouseholdName, setPendingHouseholdName] = useState<string | null>(null);
  const [householdLoading, setHouseholdLoading] = useState(true);
  const [feedViewMode, setFeedViewMode] = useState<FeedViewMode>("household");

  const loadHouseholdAndMembers = useCallback(async () => {
    const supabase = createClient();
    setHouseholdLoading(true);
    setLoadingMembers(true);
    setHouseholdStatus("loading");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setMembers([]);
      setActiveHouseholdId(null);
      setActiveHouseholdName(null);
      setInviteCode(null);
      setHouseholdStatus("none");
      setPendingJoinRequests([]);
      setPendingHouseholdName(null);
      setHouseholdLoading(false);
      setLoadingMembers(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any;

    const resetNoMember = () => {
      setActiveHouseholdId(null);
      setActiveHouseholdName(null);
      setInviteCode(null);
      setMembers([]);
      setMemberCount(0);
      setPendingJoinRequests([]);
    };

    const { data: membership } = await db
      .from("household_members")
      .select("household_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    let hid: string | null = membership?.household_id ?? null;

    if (!hid) {
      const { data: pendingReq } = await db
        .from("household_join_requests")
        .select("household_id, display_name, created_at, households(name)")
        .eq("user_id", user.id)
        .eq("status", "pending")
        .maybeSingle();

      if (pendingReq) {
        const hhName =
          (pendingReq.households as { name?: string } | null)?.name?.trim() || "Ev";
        setPendingHouseholdName(hhName);
        setHouseholdStatus("pending");
        resetNoMember();
        setHouseholdLoading(false);
        setLoadingMembers(false);
        return;
      }

      const { data: hidRaw, error: rpcErr } = await supabase.rpc("ensure_own_household");
      if (rpcErr || hidRaw == null) {
        console.error("ensure_own_household:", rpcErr);
        setHouseholdStatus("none");
        resetNoMember();
        setHouseholdLoading(false);
        setLoadingMembers(false);
        return;
      }
      hid = typeof hidRaw === "string" ? hidRaw : String(hidRaw);
    } else {
      const { data: profRow } = await db
        .from("profiles")
        .select("active_household_id")
        .eq("id", user.id)
        .maybeSingle();
      const active = profRow?.active_household_id as string | null;
      if (active !== hid) {
        await db.from("profiles").update({ active_household_id: hid }).eq("id", user.id);
      }
    }

    setActiveHouseholdId(hid);
    setHouseholdStatus("member");
    setPendingHouseholdName(null);

    const { data: hh } = await db
      .from("households")
      .select("name, invite_code, max_members")
      .eq("id", hid)
      .maybeSingle();

    setActiveHouseholdName((hh?.name as string)?.trim() || "Evim");
    setInviteCode((hh?.invite_code as string) ?? null);
    setMaxMembers((hh?.max_members as number) ?? 2);

    const { count: mCount } = await db
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", hid);
    setMemberCount(mCount ?? 0);

    const { data: pendingRows } = await db
      .from("household_join_requests")
      .select("id, user_id, display_name, created_at")
      .eq("household_id", hid)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    setPendingJoinRequests((pendingRows ?? []) as PendingJoinRequest[]);

    const { data: mids } = await db.from("household_members").select("user_id").eq("household_id", hid);
    const userIds = (mids ?? []).map((m: { user_id: string }) => m.user_id);

    if (userIds.length === 0) {
      setMembers([]);
    } else {
      const { data: profs, error: perr } = await db
        .from("profiles")
        .select("id, display_name, avatar_url, created_at")
        .in("id", userIds)
        .order("display_name");
      if (!perr && profs) setMembers(profs as Profile[]);
      else setMembers([]);
    }

    setHouseholdLoading(false);
    setLoadingMembers(false);
  }, []);

  useEffect(() => {
    void loadHouseholdAndMembers();
  }, [loadHouseholdAndMembers]);

  const toggleAuthor = useCallback((id: string) => {
    setSelectedAuthorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const clearAuthors = useCallback(() => setSelectedAuthorIds([]), []);

  const hasActiveFilter = selectedAuthorIds.length > 0;

  const requestHouseholdJoin = useCallback(
    async (code: string, displayName: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("request_household_join", {
        p_code: code.trim(),
        p_display_name: displayName.trim(),
      });
      if (error) return { ok: false, error: error.message };
      const row = data as RpcResult | null;
      if (!row?.ok) return { ok: false, error: householdErrorMessage(row?.error) };
      await loadHouseholdAndMembers();
      return { ok: true };
    },
    [loadHouseholdAndMembers]
  );

  const approveJoinRequest = useCallback(
    async (requestId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("approve_household_join", {
        p_request_id: requestId,
      });
      if (error) return { ok: false, error: error.message };
      const row = data as RpcResult | null;
      if (!row?.ok) return { ok: false, error: householdErrorMessage(row?.error) };
      await loadHouseholdAndMembers();
      return { ok: true };
    },
    [loadHouseholdAndMembers]
  );

  const rejectJoinRequest = useCallback(
    async (requestId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("reject_household_join", {
        p_request_id: requestId,
      });
      if (error) return { ok: false, error: error.message };
      const row = data as RpcResult | null;
      if (!row?.ok) return { ok: false, error: householdErrorMessage(row?.error) };
      await loadHouseholdAndMembers();
      return { ok: true };
    },
    [loadHouseholdAndMembers]
  );

  const value = useMemo(
    () => ({
      members,
      selectedAuthorIds,
      toggleAuthor,
      clearAuthors,
      loadingMembers,
      hasActiveFilter,
      activeHouseholdId,
      activeHouseholdName,
      inviteCode,
      householdStatus,
      memberCount,
      maxMembers,
      pendingJoinRequests,
      pendingHouseholdName,
      householdLoading,
      refreshHousehold: loadHouseholdAndMembers,
      requestHouseholdJoin,
      approveJoinRequest,
      rejectJoinRequest,
      feedViewMode,
      setFeedViewMode,
    }),
    [
      members,
      selectedAuthorIds,
      toggleAuthor,
      clearAuthors,
      loadingMembers,
      hasActiveFilter,
      activeHouseholdId,
      activeHouseholdName,
      inviteCode,
      householdStatus,
      memberCount,
      maxMembers,
      pendingJoinRequests,
      pendingHouseholdName,
      householdLoading,
      loadHouseholdAndMembers,
      requestHouseholdJoin,
      approveJoinRequest,
      rejectJoinRequest,
      feedViewMode,
      setFeedViewMode,
    ]
  );

  return (
    <FeedFilterContext.Provider value={value}>{children}</FeedFilterContext.Provider>
  );
}

export function useFeedFilter(): FeedFilterContextValue {
  const ctx = useContext(FeedFilterContext);
  if (!ctx) {
    throw new Error("useFeedFilter must be used within FeedFilterProvider");
  }
  return ctx;
}
