"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Loader2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/orders";
  const handoffStatus = searchParams.get("handoff");

  const { refreshUser, showToast } = useStore();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      await refreshUser();
      showToast(`Welcome back, ${data.user.firstname}!`);
      router.push(redirectPath.startsWith("/") ? redirectPath : "/orders");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
      <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-soft space-y-6">
        <div className="text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            FASHION ALLEY ACCOUNT
          </span>
          <h1 className="mt-2 font-serif text-3xl text-espresso">Sign In</h1>
          <p className="mt-1 text-xs text-cocoa/70">
            Sign in to like products, place orders, and view your order history.
          </p>
        </div>

        {handoffStatus === "expired" ? (
          <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 text-center">
            That one-time checkout link has expired or was already used. Please sign in to continue to checkout.
          </div>
        ) : (
          redirectPath === "/checkout" && (
            <div className="px-4 py-3 rounded-2xl bg-blush-soft/75 border border-blush text-xs text-espresso text-center">
              Please sign in or create an account to place your order. Your cart items are saved.
            </div>
          )
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <input
            type="tel"
            inputMode="tel"
            name="fa_login_phone"
            required
            autoComplete="off"
            readOnly={!unlocked}
            onPointerDown={() => setUnlocked(true)}
            onFocus={() => setUnlocked(true)}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="password"
            name="fa_login_secret"
            required
            autoComplete="new-password"
            readOnly={!unlocked}
            onPointerDown={() => setUnlocked(true)}
            onFocus={() => setUnlocked(true)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />

          <div className="flex justify-end -mt-1">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-espresso/80 hover:text-espresso underline underline-offset-2"
            >
              Forgot Password?
            </Link>
          </div>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            <span>{loading ? "Signing In..." : "Sign In"}</span>
          </button>
        </form>

        <p className="text-center text-xs text-cocoa/75">
          New to Fashion Alley?{" "}
          <Link
            href={`/register?redirect=${encodeURIComponent(redirectPath)}`}
            className="text-espresso font-semibold underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-cocoa/65">Loading...</div>}>
      <LoginInner />
    </Suspense>
  );
}
