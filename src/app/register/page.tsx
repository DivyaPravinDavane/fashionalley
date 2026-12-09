"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus, Loader2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get("redirect") || "/orders";

  const { refreshUser, showToast } = useStore();
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [password, setPassword] = useState("");
  const [address1, setAddress1] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstname,
          lastname,
          email,
          telephone,
          password,
          address1,
          city,
          postcode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      await refreshUser();
      showToast(`Welcome to Fashion Alley, ${data.user.firstname}!`);
      router.push(redirectPath.startsWith("/") ? redirectPath : "/orders");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-14 lg:py-16">
      <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-soft space-y-6">
        <div className="text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            JOIN FASHION ALLEY
          </span>
          <h1 className="mt-2 font-serif text-3xl text-espresso">Create Account</h1>
          <p className="mt-1 text-xs text-cocoa/70">
            Create an account to like products, place orders, and track your deliveries.
          </p>
        </div>

        {redirectPath === "/checkout" && (
          <div className="px-4 py-3 rounded-2xl bg-blush-soft/75 border border-blush text-xs text-espresso text-center">
            Create your account to place your order. Your cart items will stay saved.
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <input
              type="text"
              name="fa_reg_firstname"
              required
              autoComplete="off"
              readOnly={!unlocked}
              onPointerDown={() => setUnlocked(true)}
              onFocus={() => setUnlocked(true)}
              value={firstname}
              onChange={(e) => setFirstname(e.target.value)}
              placeholder="First Name *"
              className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />
            <input
              type="text"
              name="fa_reg_lastname"
              required
              autoComplete="off"
              readOnly={!unlocked}
              onPointerDown={() => setUnlocked(true)}
              onFocus={() => setUnlocked(true)}
              value={lastname}
              onChange={(e) => setLastname(e.target.value)}
              placeholder="Last Name *"
              className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />
          </div>
          <input
            type="email"
            name="fa_reg_email"
            required
            autoComplete="off"
            readOnly={!unlocked}
            onPointerDown={() => setUnlocked(true)}
            onFocus={() => setUnlocked(true)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address *"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="tel"
            name="fa_reg_tel"
            required
            autoComplete="off"
            readOnly={!unlocked}
            onPointerDown={() => setUnlocked(true)}
            onFocus={() => setUnlocked(true)}
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
            placeholder="Phone Number *"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="password"
            name="fa_reg_secret"
            required
            minLength={6}
            autoComplete="new-password"
            readOnly={!unlocked}
            onPointerDown={() => setUnlocked(true)}
            onFocus={() => setUnlocked(true)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters) *"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />

          <div className="pt-2 border-t border-blush/50 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cocoa/60">
              Default Address (Optional)
            </p>
            <input
              type="text"
              value={address1}
              onChange={(e) => setAddress1(e.target.value)}
              placeholder="Street Address"
              className="w-full px-4 py-2.5 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="px-4 py-2.5 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none"
              />
              <input
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                placeholder="PIN Code"
                className="px-4 py-2.5 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none"
              />
            </div>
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
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>{loading ? "Creating Account..." : "Register"}</span>
          </button>
        </form>

        <p className="text-center text-xs text-cocoa/75">
          Already registered?{" "}
          <Link
            href={`/login?redirect=${encodeURIComponent(redirectPath)}`}
            className="text-espresso font-semibold underline"
          >
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-cocoa/65">Loading...</div>}>
      <RegisterInner />
    </Suspense>
  );
}
