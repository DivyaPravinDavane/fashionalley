"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import type { DbProduct } from "@/lib/catalog";
import { useStore } from "@/context/StoreContext";

export function ProductCarouselRow({
  title,
  products,
}: {
  title: string;
  products: DbProduct[];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toggleWishlist, isWishlisted } = useStore();

  if (!products || products.length === 0) return null;

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.72;
    scrollRef.current.scrollBy({
      left: dir === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <div className="flex items-center justify-center gap-4 sm:gap-6 mb-7">
        <div className="h-[1px] flex-1 max-w-[160px] bg-blush" />
        <h2 className="font-serif italic text-2xl sm:text-[28px] text-espresso font-normal tracking-tight">
          {title}
        </h2>
        <div className="h-[1px] flex-1 max-w-[160px] bg-blush" />
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => scroll("left")}
          aria-label={`Scroll ${title} left`}
          className="hidden md:flex absolute -left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-blush shadow-soft items-center justify-center text-espresso hover:bg-blush-soft transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-1"
        >
          {products.map((product) => {
            const wishlisted = isWishlisted(product.productId);
            return (
              <div
                key={product.productId}
                className="snap-start shrink-0 w-[180px] sm:w-[200px] lg:w-[calc((100%-80px)/6)] group relative rounded-2xl bg-white/85 p-2 border border-blush/40 shadow-card hover:shadow-soft transition-all"
              >
                <div className="relative aspect-square rounded-xl overflow-hidden bg-blush-soft">
                  <Link href={`/product/${product.productId}`} className="block w-full h-full">
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <button
                    type="button"
                    aria-label="Toggle wishlist"
                    onClick={() => toggleWishlist(product.productId)}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/85 flex items-center justify-center text-espresso shadow-xs hover:bg-white transition-colors"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        wishlisted ? "fill-[#C96B6B] text-[#C96B6B]" : "text-espresso/75"
                      }`}
                    />
                  </button>
                </div>
                <Link href={`/product/${product.productId}`} className="block pt-2.5 px-1 pb-1">
                  <div className="text-xs font-medium text-espresso line-clamp-1 group-hover:underline">
                    {product.name}
                  </div>
                  <div className="text-xs font-bold text-espresso mt-0.5">
                    ₹{product.effectivePrice.toLocaleString("en-IN")}
                  </div>
                </Link>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => scroll("right")}
          aria-label={`Scroll ${title} right`}
          className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-blush shadow-soft items-center justify-center text-espresso hover:bg-blush-soft transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

export function LastViewedCarousel({ excludeProductId }: { excludeProductId?: number }) {
  const { lastViewed } = useStore();
  const filtered = excludeProductId
    ? lastViewed.filter((p) => p.productId !== excludeProductId)
    : lastViewed;

  if (filtered.length === 0) return null;
  return <ProductCarouselRow title="Last Viewed" products={filtered} />;
}
