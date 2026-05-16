"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase-client";
import { householdErrorMessage } from "@/lib/household-errors";

type RpcResult = { ok?: boolean; error?: string };

export default function KayitPage() {
  const router = useRouter();
  const supabase = createClient();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const name = displayName.trim();
    if (!name) {
      setError("İsim gerekli.");
      return;
    }

    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalı.");
      return;
    }

    const code = inviteCode.trim().toUpperCase();
    if (code && code.length < 4) {
      setError("Davet kodu en az 4 karakter olmalı.");
      return;
    }

    setLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: undefined,
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: profileError } = await (supabase as any).from("profiles").upsert({
        id: data.user.id,
        display_name: name,
      });

      if (profileError) console.error("Profil oluşturma hatası:", profileError);

      const { data: sess } = await supabase.auth.getSession();
      if (sess.session) {
        if (code) {
          const { data: joinData, error: joinErr } = await supabase.rpc("request_household_join", {
            p_code: code,
            p_display_name: name,
          });
          if (joinErr) {
            console.error("request_household_join:", joinErr);
            setError(joinErr.message);
            setLoading(false);
            return;
          }
          const row = joinData as RpcResult | null;
          if (!row?.ok) {
            setError(householdErrorMessage(row?.error));
            setLoading(false);
            return;
          }
        } else {
          const { error: rpcErr } = await supabase.rpc("ensure_own_household");
          if (rpcErr) console.error("ensure_own_household:", rpcErr);
        }
      }
    }

    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <div className="flex justify-center mb-3">
            <div className="text-green-800">
              <svg fill="none" height="48" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="48">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
          </div>
          <h1 className="text-3xl font-bold text-green-900">HOMINST</h1>
          <p className="text-gray-500 text-sm mt-2">Aile paylaşım platformu</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-gray-800">Kayıt Ol</h2>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">İsim</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Profilde görünecek adın"
              required
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <p className="text-[10px] text-gray-400 mt-1">Eve katılırken bu isim doğrulanır.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Davet kodu <span className="text-gray-400 font-normal">(isteğe bağlı)</span>
            </label>
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Ev sahibinden aldığın kod"
              maxLength={12}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm font-mono uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">E-posta</label>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="herhangi@birsey.xyz"
              required
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Şifre</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              required
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-800 text-white py-3 rounded-xl font-semibold text-sm hover:bg-green-700 transition-colors disabled:opacity-60"
          >
            {loading ? "Kayıt yapılıyor..." : "Kayıt Ol"}
          </button>

          <p className="text-center text-sm text-gray-500">
            Zaten hesabın var mı?{" "}
            <Link href="/giris" className="text-green-700 font-semibold hover:underline">
              Giriş Yap
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}