"use client";

import type { ReactNode } from "react";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-client";
import type { Post, Category, Profile } from "@/lib/database.types";
import CategoryScroll from "@/components/CategoryScroll";
import MainTabs, { type MainTab } from "@/components/MainTabs";
import PostCard from "@/components/PostCard";
import AIBanner from "@/components/AIBanner";
import FeedSectionHeader from "@/components/FeedSectionHeader";
import {
  feedSectionKeyEquals,
  feedSectionLabel,
  getFeedSectionKey,
} from "@/lib/feed-time";
import { useFeedFilter } from "@/contexts/FeedFilterContext";

const TAB_PLACEHOLDERS: Record<
  Exclude<MainTab, "Akış">,
  { headline: string; body: string }
> = {
  Görevler: {
    headline: "Görevler yakında",
    body: "Aile içi yapılacakları burada listeleyip takip edebileceksin. Şimdilik akıştan devam et.",
  },
  Takvim: {
    headline: "Takvim yakında",
    body: "Önemli günleri ve etkinlikleri paylaşmak için takvim sekmesi üzerinde çalışıyoruz.",
  },
  Alışveriş: {
    headline: "Alışveriş listesi yakında",
    body: "Ortak market listesi burada olacak; gelişmeleri Ana Sayfa akışından takip et.",
  },
};

export default function FeedPage() {
  const supabase = createClient();
  const router = useRouter();
  const {
    selectedAuthorIds,
    hasActiveFilter,
    activeHouseholdId,
    householdLoading,
    householdStatus,
    pendingHouseholdName,
    feedViewMode,
    members,
  } = useFeedFilter();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string>();
  const [activeCategory, setActiveCategory] = useState<Category | "ALL">("ALL");
  const [activeTab, setActiveTab] = useState<MainTab>("Akış");

  const fetchPosts = useCallback(
    async (userId?: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabase as any;

      if (!activeHouseholdId) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const uid = userId ?? currentUserId;
      if (feedViewMode === "private" && !uid) {
        setPosts([]);
        setLoading(false);
        return;
      }

      let q = db
        .from("posts")
        .select("*")
        .eq("household_id", activeHouseholdId)
        .order("created_at", { ascending: false });

      if (feedViewMode === "private") {
        q = q.eq("user_id", uid).eq("visibility", "private");
      } else {
        q = q.eq("visibility", "household");
      }

      if (activeCategory !== "ALL") {
        q = q.eq("category", activeCategory);
      }

      if (feedViewMode === "household" && selectedAuthorIds.length > 0) {
        q = q.in("user_id", selectedAuthorIds);
      }

      const { data: rows, error } = await q;

      if (error) {
        console.error("Feed hatası:", error);
        setLoading(false);
        return;
      }

      const postRows = rows ?? [];
      if (postRows.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }

      const postIds = postRows.map((p: { id: string }) => p.id);
      const authorIds = [...new Set(postRows.map((p: { user_id: string }) => p.user_id))];

      const [{ data: profs, error: profErr }, { data: likesRows }, { data: commentRows }, { data: thanksRows }] =
        await Promise.all([
          db.from("profiles").select("id, display_name, avatar_url, created_at").in("id", authorIds),
          db.from("likes").select("post_id, user_id").in("post_id", postIds),
          db.from("comments").select("id, post_id").in("post_id", postIds),
          db.from("post_thanks").select("post_id, user_id").in("post_id", postIds),
        ]);

      if (profErr) {
        console.error("Profil yükleme hatası:", profErr);
      }

      const profileById: Record<string, Profile> = Object.fromEntries(
        (profs ?? []).map((p: Profile) => [p.id, p])
      );

      const likesList = (likesRows ?? []) as { post_id: string; user_id: string }[];
      const commentsList = (commentRows ?? []) as { id: string; post_id: string }[];
      const thanksList = (thanksRows ?? []) as { post_id: string; user_id: string }[];

      const enriched: Post[] = postRows.map((p: Record<string, unknown>) => {
        const id = p.id as string;
        const user_id = p.user_id as string;
        const postLikes = likesList.filter((l) => l.post_id === id);
        const postComments = commentsList.filter((c) => c.post_id === id);

        return {
          id,
          user_id,
          content: p.content as string,
          category: p.category as Post["category"],
          image_url: (p.image_url as string | null) ?? null,
          created_at: p.created_at as string,
          household_id: (p.household_id as string | null) ?? null,
          visibility: (p.visibility as Post["visibility"]) ?? "household",
          profiles: profileById[user_id],
          likes_count: postLikes.length,
          comments_count: postComments.length,
          user_liked: uid ? postLikes.some((l) => l.user_id === uid) : false,
          user_thanked: uid ? thanksList.some((t) => t.post_id === id && t.user_id === uid) : false,
        };
      });

      setPosts(enriched);
      setLoading(false);
    },
    [activeCategory, currentUserId, supabase, selectedAuthorIds, activeHouseholdId, feedViewMode, activeTab]
  );

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/giris");
        return;
      }
      setCurrentUserId(user.id);
    };
    init();
  }, [router, supabase]);

  useEffect(() => {
    if (activeTab !== "Akış") setLoading(false);
  }, [activeTab]);

  useEffect(() => {
    if (!currentUserId || householdLoading || activeTab !== "Akış") return;
    void fetchPosts(currentUserId);
  }, [
    currentUserId,
    activeCategory,
    selectedAuthorIds,
    activeHouseholdId,
    householdLoading,
    feedViewMode,
    activeTab,
    fetchPosts,
  ]);

  useEffect(() => {
    if (!currentUserId || householdLoading || !activeHouseholdId || activeTab !== "Akış") return;
    const channel = supabase
      .channel(`posts-realtime-${activeHouseholdId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "posts",
          filter: `household_id=eq.${activeHouseholdId}`,
        },
        () => {
          void fetchPosts(currentUserId);
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, currentUserId, householdLoading, activeHouseholdId, feedViewMode, fetchPosts, activeTab]);

  const handleDelete = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const isFeedTab = activeTab === "Akış";

  return (
    <>
      {isFeedTab && <CategoryScroll active={activeCategory} onSelect={setActiveCategory} />}
      <MainTabs active={activeTab} onSelect={setActiveTab} />

      <main className="flex-1 overflow-y-auto pb-36">
        {!isFeedTab ? (
          <div className="px-6 py-14 text-center max-w-sm mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center mx-auto mb-4 text-2xl">
              {activeTab === "Görevler" && "✓"}
              {activeTab === "Takvim" && "📅"}
              {activeTab === "Alışveriş" && "🛒"}
            </div>
            <h3 className="text-lg font-bold text-gray-800">
              {TAB_PLACEHOLDERS[activeTab].headline}
            </h3>
            <p className="text-sm text-gray-500 mt-2 leading-relaxed">
              {TAB_PLACEHOLDERS[activeTab].body}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("Akış")}
              className="mt-6 text-sm font-semibold text-green-800 bg-green-50 border border-green-200 rounded-xl px-5 py-2.5 hover:bg-green-100 transition-colors"
            >
              Akışa dön
            </button>
          </div>
        ) : householdLoading || loading ? (
          <div className="flex justify-center items-center py-16">
            <div className="w-8 h-8 border-2 border-green-700 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : householdStatus === "pending" ? (
          <div className="text-center py-16 px-6 max-w-sm mx-auto">
            <p className="text-lg font-bold text-amber-800">Onay bekleniyor</p>
            <p className="text-sm text-gray-500 mt-2 leading-relaxed">
              <strong>{pendingHouseholdName ?? "Ev"}</strong> evine katılım talebin ev sahibinde.
              Onaylanınca paylaşımları burada göreceksin.
            </p>
            <button
              type="button"
              onClick={() => router.push("/profil")}
              className="mt-6 text-sm font-semibold text-green-800 bg-green-50 border border-green-200 rounded-xl px-5 py-2.5"
            >
              Profile git
            </button>
          </div>
        ) : householdStatus !== "member" || !activeHouseholdId ? (
          <div className="text-center py-16 px-6 max-w-sm mx-auto text-gray-500 text-sm">
            <p>Henüz bir eve bağlı değilsin.</p>
            <button
              type="button"
              onClick={() => router.push("/profil")}
              className="mt-4 text-sm font-semibold text-green-800 underline"
            >
              Profilden eve katıl
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <svg
              className="mx-auto mb-3 opacity-30"
              fill="none"
              height="48"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
              width="48"
            >
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <p className="text-sm">
              {hasActiveFilter
                ? "Seçilen kişilerin bu filtreye uygun paylaşımı yok."
                : "Henüz paylaşım yok."}
            </p>
            <p className="text-xs mt-1">
              {hasActiveFilter
                ? "Üstteki yüzlere dokunarak filtreyi değiştir veya Tümü’ne bas."
                : "İlk paylaşımı sen yap!"}
            </p>
          </div>
        ) : (
          posts.flatMap((post, index) => {
            const sectionKey = getFeedSectionKey(post.created_at);
            const prevKey =
              index > 0 ? getFeedSectionKey(posts[index - 1].created_at) : null;
            const showHeader =
              index === 0 || !prevKey || !feedSectionKeyEquals(sectionKey, prevKey);
            const nodes: ReactNode[] = [];
            if (showHeader) {
              nodes.push(
                <FeedSectionHeader
                  key={`sec-${post.id}-${feedSectionLabel(sectionKey)}`}
                  label={feedSectionLabel(sectionKey)}
                  showTopRule={index > 0}
                />
              );
            }
            nodes.push(
              <PostCard
                key={post.id}
                post={post}
                currentUserId={currentUserId}
                isHouseholdMember={members.length > 0}
                onDeleted={handleDelete}
                onUpdated={(id, content) =>
                  setPosts((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, content } : p))
                  )
                }
              />
            );
            return nodes;
          })
        )}
      </main>

      <button
        onClick={() => router.push("/paylas")}
        className="fixed bottom-24 right-6 w-14 h-14 bg-green-800 text-white rounded-full flex items-center justify-center shadow-lg z-50 max-w-md"
      >
        <svg
          fill="none"
          height="28"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
          viewBox="0 0 24 24"
          width="28"
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
      </button>

      <AIBanner />
    </>
  );
}
