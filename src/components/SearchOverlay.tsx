"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X, ArrowRight, Loader2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { handleOcImageError } from "@/lib/ocImage";
import type { DbProduct } from "@/lib/catalog";

export function SearchOverlay() {
  const router = useRouter();
  const { isSearchOpen, setIsSearchOpen } = useStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DbProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSearchOpen) return;
    const handle = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(query.trim())}&limit=8`
        );
        const data = await res.json();
        setResults(data.products || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(handle);
  }, [query, isSearchOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSearchOpen(false)}
            className="fixed inset-0 bg-espresso/30 backdrop-blur-xs z-50"
          />
          <motion.div
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed top-0 inset-x-0 z-50 bg-ivory border-b border-blush shadow-luxe"
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-3 border-b border-blush pb-3"
              >
                <Search className="w-5 h-5 text-espresso/70 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search hair claws, scrunchies, gift combos, pins, SKU..."
                  className="w-full bg-transparent text-base sm:text-lg text-espresso placeholder:text-cocoa/45 focus:outline-none"
                />
                {loading && <Loader2 className="w-4 h-4 animate-spin text-espresso/60" />}
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-espresso text-ivory text-xs font-semibold"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  className="p-2 rounded-full hover:bg-blush-soft text-espresso"
                  aria-label="Close search"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-widest text-cocoa/60">
                    {query.trim() ? `Matches (${results.length})` : "Latest Additions"}
                  </span>
                  <Link
                    href={`/search?q=${encodeURIComponent(query.trim())}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="text-xs font-semibold text-espresso flex items-center gap-1 hover:underline"
                  >
                    <span>See all results</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {results.length === 0 && !loading ? (
                  <p className="py-8 text-center text-sm text-cocoa/65">
                    No products matched &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {results.map((product) => (
                      <Link
                        key={product.productId}
                        href={`/product/${product.productId}`}
                        onClick={() => setIsSearchOpen(false)}
                        className="group flex items-center gap-3 p-2.5 rounded-xl bg-white/80 border border-blush/40 hover:border-blush hover:shadow-card transition-all"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          onError={handleOcImageError}
                          className="w-14 h-14 rounded-lg object-cover bg-blush-soft shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-espresso group-hover:underline line-clamp-1">
                            {product.name}
                          </div>
                          <div className="text-xs font-bold text-espresso mt-0.5">
                            ₹{product.effectivePrice.toLocaleString("en-IN")}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
