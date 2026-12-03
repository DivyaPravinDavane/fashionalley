"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Heart, ShoppingCart, Check } from "lucide-react";
import type { DbProduct } from "@/lib/catalog";
import { useStore } from "@/context/StoreContext";

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function DbProductCard({
  product,
  index = 0,
}: {
  product: DbProduct;
  index?: number;
}) {
  const { cart, addToCart, toggleWishlist, isWishlisted } = useStore();
  const inCart = cart.some((item) => item.product.productId === product.productId);
  const outOfStock = product.quantity <= 0;
  const wishlisted = isWishlisted(product.productId);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inCart && !outOfStock) {
      addToCart(product, 1, false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.2) }}
      className="group flex flex-col bg-white/85 rounded-xl sm:rounded-2xl p-2 sm:p-3 border border-blush/45 shadow-card hover:shadow-soft transition-all duration-300"
    >
      <div className="relative aspect-square w-full rounded-lg sm:rounded-xl overflow-hidden bg-blush-soft/70">
        <Link href={`/product/${product.productId}`} className="block w-full h-full">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>

        {outOfStock ? (
          <span className="absolute top-2 left-2 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-rose-700 text-ivory text-[9px] sm:text-[10px] font-semibold tracking-wide">
            Out of Stock
          </span>
        ) : (
          product.discountPercent > 0 && (
            <span className="absolute top-2 left-2 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-espresso text-ivory text-[9px] sm:text-[10px] font-semibold tracking-wide">
              {product.discountPercent}% OFF
            </span>
          )
        )}

        <motion.button
          whileTap={{ scale: 0.85 }}
          type="button"
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          onClick={() => toggleWishlist(product.productId)}
          className="absolute top-2 right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-espresso shadow-xs hover:bg-white transition-colors"
        >
          <Heart
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors ${
              wishlisted ? "fill-[#C96B6B] text-[#C96B6B]" : "text-espresso/75"
            }`}
          />
        </motion.button>
      </div>

      <div className="pt-2.5 sm:pt-3 px-0.5 sm:px-1 flex-1 flex flex-col justify-between gap-2">
        <div>
          <Link
            href={`/product/${product.productId}`}
            className="block font-sans text-[12.5px] sm:text-[14.5px] font-medium text-espresso leading-snug hover:underline underline-offset-2 line-clamp-2 min-h-[2.1rem] sm:min-h-[2.4rem]"
          >
            {product.name}
          </Link>

          <div className="mt-1 flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <span className="text-[13.5px] sm:text-[15px] font-bold text-espresso">
                {formatINR(product.effectivePrice)}
              </span>
              {product.specialPrice !== null &&
                product.specialPrice < product.price && (
                  <span className="text-[11px] sm:text-xs text-cocoa/45 line-through">
                    {formatINR(product.price)}
                  </span>
                )}
            </div>
            {product.model && (
              <span className="hidden sm:inline text-[10px] text-cocoa/55 uppercase tracking-wider">
                {product.model}
              </span>
            )}
          </div>
          {product.quantity > 0 && product.quantity <= 5 && (
            <p className="mt-1 text-[10.5px] font-medium text-amber-700">
              Only {product.quantity} left in stock
            </p>
          )}
        </div>

        <motion.button
          whileTap={{ scale: outOfStock ? 1 : 0.98 }}
          type="button"
          disabled={outOfStock}
          onClick={handleAddToCart}
          className={`w-full py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-lg sm:rounded-xl text-[11.5px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-all duration-200 ${
            outOfStock
              ? "bg-blush-soft/50 text-cocoa/55 cursor-not-allowed"
              : inCart
                ? "bg-espresso text-ivory"
                : "bg-blush-soft hover:bg-blush text-espresso"
          }`}
        >
          {outOfStock ? (
            <span>Out of Stock</span>
          ) : inCart ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-3.5 h-3.5 stroke-[1.8]" />
              <span>Add to Cart</span>
            </>
          )}
        </motion.button>
      </div>
    </motion.div>
  );
}
