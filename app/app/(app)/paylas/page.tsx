"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase-client";
import type { Category, PostVisibility } from "@/lib/database.types";

const categories: { id: Category; label: string; bg: string; text: string; activeBg: string }[] = [
  { id: "YEMEK",     label: "Yemek",     bg: "bg-orange-50", text: "text-orange-600", activeBg: "bg-orange-100 ring-2 ring-orange-400" },
  { id: "TEMIZLIK",  label: "Temizlik",  bg: "bg-green-50",  text: "text-green-600",  activeBg: "bg-green-100 ring-2 ring-green-600" },
  { id: "ALISVERIS", label: "Alışveriş", bg: "bg-purple-50", text: "text-purple-600", activeBg: "bg-purple-100 ring-2 ring-purple-400" },
  { id: "COCUK",     label: "Çocuk",     bg: "bg-blue-50",   text: "text-blue-600",   activeBg: "bg-blue-100 ring-2 ring-blue-400" },
  { id: "DIGER",     label: "Diğer",     bg: "bg-gray-100",  text: "text-gray-600",   activeBg: "bg-gray-200 ring-2 ring-gray-400" },
];

export default function PaylasPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState("");
  const [category, setCategory] = useState<Category>("YEMEK");
  const [visibility, setVisibility] = useState<PostVisibility>("household");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Fotoğraf 10MB'dan küçük olmalı.");
      return;
    }
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setError("Bir şeyler yaz!");
      return;
    }
    setError("");
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      router.push("/giris");
      return;
    }

    const displayName =
      (user.user_metadata as { display_name?: string } | undefined)?.display_name ??
      user.email?.split("@")[0] ??
      "Kullanıcı";

    // FK: posts.user_id -> profiles.id — profil yoksa INSERT başarısız olur
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: profErr } = await (supabase as any)
      .from("profiles")
      .upsert({ id: user.id, display_name: displayName }, { onConflict: "id" });

    if (profErr) {
      setError("Profil kaydı başarısız: " + profErr.message);
      setLoading(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabase as any;
    let householdId: string | null = null;
    const { data: profRow } = await db
      .from("profiles")
      .select("active_household_id")
      .eq("id", user.id)
      .maybeSingle();
    householdId = (profRow?.active_household_id as string) ?? null;

    if (!householdId) {
      const { data: hidRaw, error: rpcErr } = await supabase.rpc("ensure_own_household");
      if (rpcErr || hidRaw == null) {
        setError("Aile grubu oluşturulamadı. Supabase SQL migration çalıştırıldı mı?");
        setLoading(false);
        return;
      }
      householdId = typeof hidRaw === "string" ? hidRaw : String(hidRaw);
    }

    let imageUrl: string | null = null;
    let uploadedPath: string | null = null;

    if (image) {
      const ext = image.name.split(".").pop() || "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      uploadedPath = path;
      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(path, image, { upsert: true });

      if (uploadError) {
        setError("Fotoğraf yüklenemedi: " + uploadError.message);
        setLoading(false);
        return;
      }

      const { data: urlData } = supabase.storage.from("posts").getPublicUrl(path);
      imageUrl = urlData.publicUrl;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: postData, error: insertError } = await (supabase as any)
      .from("posts")
      .insert({
        user_id: user.id,
        content: content.trim(),
        category,
        image_url: imageUrl,
        household_id: householdId,
        visibility,
      })
      .select()
      .single();

    if (insertError) {
      if (uploadedPath) {
        await supabase.storage.from("posts").remove([uploadedPath]);
      }
      setError("Paylaşılamadı: " + insertError.message + " (kod: " + insertError.code + ")");
      setLoading(false);
      return;
    }

    if (!postData) {
      if (uploadedPath) {
        await supabase.storage.from("posts").remove([uploadedPath]);
      }
      setError("Paylaşım kaydedilemedi, tekrar dene.");
      setLoading(false);
      return;
    }

    setLoading(false);
    router.push("/");
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      <div className="bg-white px-4 py-4 border-b border-gray-100 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-gray-500 p-1">
          <svg
            fill="none"
            height="24"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="24"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <h2 className="text-lg font-bold text-gray-800">Yeni Paylaşım</h2>
      </div>

      <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-5">
        {error && (
          <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>
        )}

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">Kategori</label>
          <div className="flex gap-2 flex-wrap">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                  category === cat.id
                    ? `${cat.activeBg} ${cat.text}`
                    : `${cat.bg} ${cat.text}`
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">Kim görsün?</label>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setVisibility("household")}
              className={`flex-1 py-3 rounded-xl text-sm font-bold border-2 transition-all ${
                visibility === "household"
                  ? "bg-green-50 border-green-600 text-green-800"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              🏠 Ev akışı
              <span className="block text-xs font-normal mt-0.5">Ev üyeleri görsün</span>
            </button>
            <button
              type="button"
              onClick={() => setVisibility("private")}
              className={`flex-1 py-3 rounded-xl text-sm font-bold border-2 transition-all ${
                visibility === "private"
                  ? "bg-purple-50 border-purple-600 text-purple-800"
                  : "bg-gray-50 border-gray-200 text-gray-500"
              }`}
            >
              🔒 Sadece ben
              <span className="block text-xs font-normal mt-0.5">Yalnızca sen görürsün</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Ne paylaşmak istiyorsun?
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Bugün ne yaptın? Aileyle paylaş..."
            rows={4}
            maxLength={500}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
          />
          <p className="text-xs text-gray-400 text-right mt-1">{content.length}/500</p>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Fotoğraf (isteğe bağlı)
          </label>
          {imagePreview ? (
            <div className="relative rounded-xl overflow-hidden h-48 w-full mb-2">
              <Image src={imagePreview} alt="Önizleme" fill className="object-cover" sizes="448px" />
              <button
                type="button"
                onClick={() => {
                  setImage(null);
                  setImagePreview(null);
                }}
                className="absolute top-2 right-2 bg-black/50 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm"
              >
                ×
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full h-32 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-green-300 hover:text-green-500 transition-colors"
            >
              <svg
                fill="none"
                height="28"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                width="28"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" x2="12" y1="3" y2="15" />
              </svg>
              <span className="text-xs">Fotoğraf seç veya çek</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageSelect}
            className="hidden"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !content.trim()}
          className="w-full bg-green-800 text-white py-4 rounded-2xl font-semibold text-base hover:bg-green-700 transition-colors disabled:opacity-50 shadow-sm"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Paylaşılıyor...
            </span>
          ) : (
            "Paylaş"
          )}
        </button>
      </form>
    </div>
  );
}
