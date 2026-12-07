"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ArrowRight, Lock } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import type { DbProduct } from "@/lib/catalog";
import { DbProductCard } from "@/components/DbProductCard";

export default function WishlistPage() {
  const { wishlist, user } = useStore();
  const [products, setProducts] = useState<DbProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || wishlist.length === 0) {
      setProducts([]);
      return;
    }
    setLoading(true);
    fetch(`/api/products?ids=${wishlist.join(",")}&context=wishlist`)
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [wishlist, user]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <div className="text-center max-w-xl mx-auto mb-10">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
          CURATED BY YOU
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-espresso">
          Your Wishlist
        </h1>
      </div>

      {!user ? (
        <div className="max-w-md mx-auto py-14 px-6 rounded-3xl bg-white/85 border border-blush/50 text-center shadow-card">
          <div className="w-14 h-14 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso mb-4">
            <Lock className="w-6 h-6 stroke-[1.6]" />
          </div>
          <h2 className="font-serif text-2xl text-espresso mb-2">
            Sign in to like &amp; save pieces
          </h2>
          <p className="text-sm text-cocoa/70 mb-6">
            Log in to your Fashion Alley account so your liked products are saved directly to your profile.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/login?redirect=/wishlist"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
            >
              Sign In
            </Link>
            <Link
              href="/register?redirect=/wishlist"
              className="px-6 py-3 rounded-full bg-blush-soft text-espresso text-xs font-semibold uppercase tracking-wider"
            >
              Register
            </Link>
          </div>
        </div>
      ) : loading ? (
        <p className="py-12 text-center text-sm text-cocoa/65">Loading saved pieces...</p>
      ) : products.length === 0 ? (
        <div className="max-w-md mx-auto py-14 px-6 rounded-3xl bg-white/80 border border-blush/50 text-center shadow-card">
          <div className="w-14 h-14 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso mb-4">
            <Heart className="w-6 h-6 stroke-[1.6]" />
          </div>
          <h2 className="font-serif text-2xl text-espresso mb-2">No saved pieces yet</h2>
          <p className="text-sm text-cocoa/70 mb-6">
            Tap the heart icon on any Fashion Alley product to save it to your account.
          </p>
          <Link
            href="/search"
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {products.map((product, idx) => (
            <DbProductCard key={product.productId} product={product} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
