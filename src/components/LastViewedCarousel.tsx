"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingCart, Check } from "lucide-react";
import type { DbProduct } from "@/lib/catalog";
import { handleOcImageError } from "@/lib/ocImage";
import { useStore } from "@/context/StoreContext";

function CarouselProductCard({ product }: { product: DbProduct }) {
  const { cart, addToCart, updateQuantity, toggleWishlist, isWishlisted } = useStore();
  const [selectedQty, setSelectedQty] = useState(1);
  const cartItem = cart.find((item) => item.product.productId === product.productId);
  const inCart = Boolean(cartItem);
  const displayQty = cartItem ? cartItem.quantity : selectedQty;
  const wishlisted = isWishlisted(product.productId);

  const handleDecrease = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (cartItem) {
      const next = cartItem.quantity - 1;
      updateQuantity(product.productId, next);
      if (next <= 0) setSelectedQty(1);
    } else {
      setSelectedQty((q) => Math.max(1, q - 1));
    }
  };

  const handleIncrease = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (cartItem) {
      updateQuantity(product.productId, cartItem.quantity + 1);
    } else {
      setSelectedQty((q) => q + 1);
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inCart) {
      addToCart(product, selectedQty, false);
    }
  };

  return (
    <div className="snap-start shrink-0 w-[180px] sm:w-[200px] lg:w-[calc((100%-80px)/6)] group relative flex flex-col justify-between rounded-2xl bg-white/85 p-2 border border-blush/40 shadow-card hover:shadow-soft transition-all">
      <div>
        <div className="relative aspect-square rounded-xl overflow-hidden bg-blush-soft">
          <Link href={`/product/${product.productId}`} className="block w-full h-full">
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              onError={handleOcImageError}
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

      <div className="pt-2 px-0.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10.5px] font-medium text-cocoa/65">Qty</span>
          <div className="inline-flex items-center rounded-full border border-blush bg-ivory px-1 py-0.5">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={handleDecrease}
              className="p-0.5 text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-2 text-[11px] font-semibold text-espresso tabular-nums select-none">
              {displayQty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={handleIncrease}
              className="p-0.5 text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          className={`w-full py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            inCart
              ? "bg-espresso text-ivory"
              : "bg-blush-soft hover:bg-blush text-espresso"
          }`}
        >
          {inCart ? (
            <>
              <Check className="w-3 h-3" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-3 h-3 stroke-[1.8]" />
              <span>Add to Cart</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function ProductCarouselRow({
  title,
  products,
}: {
  title: string;
  products: DbProduct[];
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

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
          {products.map((product) => (
            <CarouselProductCard key={product.productId} product={product} />
          ))}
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
