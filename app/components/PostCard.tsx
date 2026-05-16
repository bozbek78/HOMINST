"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import type { Post } from "@/lib/database.types";
import { createClient } from "@/lib/supabase-client";
import { formatPostTimeDetail, formatPostTimeShort } from "@/lib/feed-time";

const categoryConfig: Record<string, { bg: string; text: string; label: string }> = {
  YEMEK:     { bg: "bg-orange-50", text: "text-orange-600", label: "Yemek" },
  TEMIZLIK:  { bg: "bg-green-50",  text: "text-green-600",  label: "Temizlik" },
  ALISVERIS: { bg: "bg-purple-50", text: "text-purple-600", label: "Alışveriş" },
  COCUK:     { bg: "bg-blue-50",   text: "text-blue-600",   label: "Çocuk" },
  DIGER:     { bg: "bg-gray-100",  text: "text-gray-600",   label: "Diğer" },
};

interface PostCardProps {
  post: Post;
  currentUserId?: string;
  isHouseholdMember?: boolean;
  onDeleted?: (id: string) => void;
  onUpdated?: (id: string, content: string) => void;
}

export default function PostCard({
  post,
  currentUserId,
  isHouseholdMember,
  onDeleted,
  onUpdated,
}: PostCardProps) {
  const supabase = createClient();
  const cat = categoryConfig[post.category] ?? categoryConfig.DIGER;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const timeShort = useMemo(
    () => formatPostTimeShort(post.created_at),
    [post.created_at, tick]
  );
  const timeDetail = useMemo(
    () => formatPostTimeDetail(post.created_at),
    [post.created_at, tick]
  );

  const initialLiked = post.user_liked ?? false;
  const initialCount = post.likes_count ?? 0;
  const initialThanked = post.user_thanked ?? false;

  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialCount);
  const [thanked, setThanked] = useState(initialThanked);
  const [thankBusy, setThankBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [saveBusy, setSaveBusy] = useState(false);

  const canManage =
    !!currentUserId &&
    (currentUserId === post.user_id ||
      (post.visibility === "household" && isHouseholdMember));

  useEffect(() => {
    setLiked(post.user_liked ?? false);
    setLikeCount(post.likes_count ?? 0);
    setThanked(post.user_thanked ?? false);
  }, [post.id, post.user_liked, post.likes_count, post.user_thanked]);

  const handleLike = async () => {
    if (!currentUserId) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any;
    if (liked) {
      setLiked(false);
      setLikeCount((c) => c - 1);
      await db.from("likes").delete().match({ post_id: post.id, user_id: currentUserId });
    } else {
      setLiked(true);
      setLikeCount((c) => c + 1);
      await db.from("likes").insert({ post_id: post.id, user_id: currentUserId });
    }
  };

  const handleThank = async () => {
    if (!currentUserId || thankBusy) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any;
    setThankBusy(true);
    if (thanked) {
      setThanked(false);
      await db.from("post_thanks").delete().match({ post_id: post.id, user_id: currentUserId });
    } else {
      setThanked(true);
      const { error } = await db.from("post_thanks").insert({ post_id: post.id, user_id: currentUserId });
      if (error) {
        console.error("Teşekkür kaydı:", error);
        setThanked(false);
      }
    }
    setThankBusy(false);
  };

  const handleDelete = async () => {
    if (!canManage || !onDeleted) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from("posts").delete().eq("id", post.id);
    onDeleted(post.id);
  };

  const handleSaveEdit = async () => {
    const text = editContent.trim();
    if (!text || !canManage || !onUpdated) return;
    setSaveBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from("posts")
      .update({ content: text })
      .eq("id", post.id);
    setSaveBusy(false);
    if (!error) {
      onUpdated(post.id, text);
      setEditing(false);
    }
  };

  return (
    <article className="bg-white mt-3 p-4 border-y border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-sm font-bold text-green-800 shrink-0">
            {post.profiles?.display_name?.charAt(0).toUpperCase() ?? "?"}
          </div>
          <div>
            <h4 className="text-sm font-bold">{post.profiles?.display_name ?? "Kullanıcı"}</h4>
            <p className="text-xs font-medium text-gray-600">{timeShort}</p>
            <p className="text-[10px] text-gray-400 leading-snug mt-0.5" title={timeDetail}>
              {timeDetail}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`${cat.bg} ${cat.text} text-[10px] font-bold px-3 py-1 rounded-full uppercase`}>
              {cat.label}
            </span>
            {post.visibility === "private" && (
              <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-purple-50 text-purple-600">
                🔒 Gizli
              </span>
            )}
          </div>
          {canManage && onDeleted && (
            <div className="flex items-center gap-1">
              {onUpdated && (currentUserId === post.user_id || post.visibility === "household") && (
                <button
                  type="button"
                  onClick={() => {
                    setEditContent(post.content);
                    setEditing((v) => !v);
                  }}
                  className="text-gray-300 hover:text-green-700 transition-colors text-[10px] font-bold px-1"
                >
                  {editing ? "İptal" : "Düzenle"}
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="text-gray-300 hover:text-red-400 transition-colors"
              >
                <svg fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="18">
                  <polyline points="3 6 5 6 21 6" /><path d="m19 6-.867 12.142A2 2 0 0 1 16.138 20H7.862a2 2 0 0 1-1.995-1.858L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mb-3 flex flex-col gap-2">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            rows={3}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={saveBusy}
            onClick={() => void handleSaveEdit()}
            className="self-end text-xs font-semibold px-3 py-1.5 rounded-lg bg-green-800 text-white disabled:opacity-50"
          >
            {saveBusy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-800 mb-3">{post.content}</p>
      )}

      {post.image_url && (
        <div className="rounded-xl overflow-hidden mb-3 relative h-48 w-full">
          <Image
            src={post.image_url}
            alt="Paylaşım görseli"
            fill
            className="object-cover"
            sizes="(max-width: 448px) 100vw, 448px"
          />
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <button onClick={handleLike} className="flex items-center gap-1">
            <svg
              fill={liked ? "#EF4444" : "none"}
              height="16"
              stroke={liked ? "#EF4444" : "currentColor"}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
              width="16"
            >
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <span>{likeCount}</span>
          </button>
          <button className="flex items-center gap-1">
            <svg fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="16">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>{post.comments_count ?? 0}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => void handleThank()}
          disabled={thankBusy}
          className={`text-xs font-semibold px-4 py-1.5 border rounded-lg transition-colors disabled:opacity-50 ${
            thanked
              ? "bg-green-50 border-green-300 text-green-700"
              : "border-gray-300 text-gray-700 hover:bg-gray-50"
          }`}
        >
          {thankBusy ? "…" : thanked ? "Teşekkür Edildi ✓" : "Teşekkür Et"}
        </button>
      </div>
    </article>
  );
}
