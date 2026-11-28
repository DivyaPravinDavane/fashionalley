"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { User, CheckCircle2, Package, Receipt } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { LogoutButton } from "@/components/LogoutButton";

interface ProfileSnapshot {
  firstname: string;
  lastname: string;
  telephone: string;
  newsletter: boolean;
  address1: string;
  address2: string;
  city: string;
  postcode: string;
}

const EMPTY_PROFILE: ProfileSnapshot = {
  firstname: "",
  lastname: "",
  telephone: "",
  newsletter: true,
  address1: "",
  address2: "",
  city: "",
  postcode: "",
};

export default function AccountProfilePage() {
  const { user, refreshUser, showToast } = useStore();
  const [profile, setProfile] = useState<ProfileSnapshot>(EMPTY_PROFILE);
  const lastSavedRef = useRef<string>(JSON.stringify(EMPTY_PROFILE));
  const [loading, setLoading] = useState(true);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch("/api/account/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const loaded: ProfileSnapshot = {
          firstname: d?.customer?.firstname || "",
          lastname: d?.customer?.lastname || "",
          telephone: d?.customer?.telephone || "",
          newsletter: d?.customer ? Number(d.customer.newsletter) === 1 : true,
          address1: d?.address?.address_1 || "",
          address2: d?.address?.address_2 || "",
          city: d?.address?.city || "",
          postcode: d?.address?.postcode || "",
        };
        setProfile(loaded);
        lastSavedRef.current = JSON.stringify(loaded);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const persistProfile = useCallback(
    async (next: ProfileSnapshot) => {
      if (!user || !next.firstname.trim()) return;
      const serialized = JSON.stringify(next);
      if (serialized === lastSavedRef.current) return;
      try {
        const res = await fetch("/api/account/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        });
        if (!res.ok) throw new Error("Save failed");
        lastSavedRef.current = serialized;
        await refreshUser();
        setSavedOk(true);
        showToast("Profile updated");
      } catch {
        showToast("Could not update profile.");
      }
    },
    [user, refreshUser, showToast]
  );

  if (!loading && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card space-y-4">
          <User className="w-10 h-10 text-espresso mx-auto" />
          <h1 className="font-serif text-3xl text-espresso">My Account</h1>
          <p className="text-sm text-cocoa/75">
            Sign in to view your saved profile, shipping address, and orders.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/login"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-6 py-3 rounded-full bg-blush-soft text-espresso text-xs font-semibold uppercase tracking-wider"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const updateField = <K extends keyof ProfileSnapshot>(
    key: K,
    value: ProfileSnapshot[K]
  ) => {
    setSavedOk(false);
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-blush/60 mb-8">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            MY ACCOUNT{user?.email ? ` · ${user.email}` : ""}
          </span>
          <h1 className="mt-1 font-serif text-3xl text-espresso">
            Profile &amp; Saved Address
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blush-soft text-espresso text-xs font-semibold"
          >
            <Package className="w-3.5 h-3.5" />
            <span>My Orders</span>
          </Link>
          <Link
            href="/transactions"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-blush text-espresso text-xs font-semibold"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Transactions</span>
          </Link>
          <LogoutButton variant="solid" />
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void persistProfile(profile);
        }}
        className="p-6 sm:p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            required
            value={profile.firstname}
            onChange={(e) => updateField("firstname", e.target.value)}
            onBlur={() => void persistProfile(profile)}
            placeholder="First Name"
            className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="text"
            required
            value={profile.lastname}
            onChange={(e) => updateField("lastname", e.target.value)}
            onBlur={() => void persistProfile(profile)}
            placeholder="Last Name"
            className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="tel"
            value={profile.telephone}
            onChange={(e) => updateField("telephone", e.target.value)}
            onBlur={() => void persistProfile(profile)}
            placeholder="Phone Number"
            className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <label className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-ivory border border-blush text-xs font-medium text-espresso cursor-pointer">
            <input
              type="checkbox"
              checked={profile.newsletter}
              onChange={(e) => {
                const next = { ...profile, newsletter: e.target.checked };
                setSavedOk(false);
                setProfile(next);
                void persistProfile(next);
              }}
              className="accent-espresso"
            />
            <span>Subscribed to Fashion Alley Newsletter</span>
          </label>
        </div>

        <div className="pt-3 border-t border-blush/50 space-y-4">
          <h2 className="font-serif text-xl text-espresso">Default Shipping Address</h2>
          <input
            type="text"
            value={profile.address1}
            onChange={(e) => updateField("address1", e.target.value)}
            onBlur={() => void persistProfile(profile)}
            placeholder="Street Address"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <input
            type="text"
            value={profile.address2}
            onChange={(e) => updateField("address2", e.target.value)}
            onBlur={() => void persistProfile(profile)}
            placeholder="Landmark / Locality"
            className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={profile.city}
              onChange={(e) => updateField("city", e.target.value)}
              onBlur={() => void persistProfile(profile)}
              placeholder="City"
              className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />
            <input
              type="text"
              value={profile.postcode}
              onChange={(e) => updateField("postcode", e.target.value)}
              onBlur={() => void persistProfile(profile)}
              placeholder="PIN Code"
              className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />
          </div>
        </div>

        {savedOk && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 px-4 py-2.5 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-4 h-4" />
            <span>Profile changes saved.</span>
          </div>
        )}

        <div className="pt-2 flex items-center justify-between gap-3">
          <p className="text-[11px] text-cocoa/60">
            Edits save automatically when you finish typing.
          </p>
          <LogoutButton variant="outline" />
        </div>
      </form>
    </div>
  );
}
