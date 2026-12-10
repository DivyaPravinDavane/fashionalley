"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { X, Trash2, ShoppingBag, ArrowRight, Truck } from "lucide-react";
import { handleOcImageError } from "@/lib/ocImage";
import { useStore } from "@/context/StoreContext";
import { navigateToCheckoutWithHandoff } from "@/lib/checkoutHandoff";

export function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    user,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    cartSubtotal,
    shippingCost,
    discountAmount,
    cartTotal,
    shippingConfig,
    cartCount,
    stockByProductId,
    stockNotices,
  } = useStore();

  const freeThreshold = shippingConfig.freeTotal || 10000;
  const remaining = Math.max(0, freeThreshold - cartSubtotal);
  const progress = Math.min(100, Math.round((cartSubtotal / freeThreshold) * 100));

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-espresso/35 backdrop-blur-xs z-50"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 right-0 w-full max-w-md bg-ivory z-50 shadow-luxe flex flex-col"
          >
            <div className="px-6 py-5 border-b border-blush/60 flex items-center justify-between bg-white/60">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-espresso" />
                <h2 className="font-serif text-xl text-espresso">
                  Your Bag <span className="text-sm font-sans text-cocoa/60">({cartCount})</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-2 rounded-full hover:bg-blush-soft text-espresso"
                aria-label="Close bag"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {shippingConfig.freeEnabled && (
              <div className="px-6 py-3 bg-blush-soft/75 border-b border-blush/50">
                <p className="text-xs font-medium text-espresso flex items-center justify-center gap-1.5 mb-2">
                  <Truck className="w-3.5 h-3.5" />
                  {remaining === 0
                    ? "Free Shipping unlocked!"
                    : `Add ₹${remaining.toLocaleString("en-IN")} more for Free Shipping`}
                </p>
                <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-espresso rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-16 h-16 rounded-full bg-blush-soft flex items-center justify-center text-espresso mb-4">
                    <ShoppingBag className="w-7 h-7 stroke-[1.5]" />
                  </div>
                  <h3 className="font-serif text-xl text-espresso mb-1">
                    Your Fashion Alley bag is empty
                  </h3>
                  <p className="text-sm text-cocoa/65 max-w-xs mb-6">
                    Browse hair claws, scrunchies, clips, and curated gift combos.
                  </p>
                  <Link
                    href="/search"
                    onClick={() => setIsCartOpen(false)}
                    className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
                  >
                    Browse Catalog
                  </Link>
                </div>
              ) : (
                cart.map(({ product, quantity }) => {
                  const liveStock = stockByProductId[product.productId] ?? Math.max(0, product.quantity);
                  const notice = stockNotices[product.productId];
                  return (
                  <div
                    key={product.productId}
                    className="flex gap-3.5 p-3 rounded-2xl bg-white/85 border border-blush/40 shadow-xs"
                  >
                    <Link
                      href={`/product/${product.productId}`}
                      onClick={() => setIsCartOpen(false)}
                      className="w-20 h-20 rounded-xl overflow-hidden bg-blush-soft shrink-0"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        onError={handleOcImageError}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/product/${product.productId}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-sm font-medium text-espresso hover:underline line-clamp-1"
                        >
                          {product.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.productId)}
                          className="p-1 text-cocoa/45 hover:text-espresso"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs font-medium text-cocoa/75">
                          Qty: <span className="font-semibold text-espresso">{quantity}</span>
                        </span>
                        <span className="text-sm font-bold text-espresso">
                          ₹{(product.effectivePrice * quantity).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-[10.5px] font-medium ${
                          liveStock <= 0
                            ? "text-rose-700 font-semibold"
                            : liveStock <= 5 || quantity > liveStock
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {liveStock <= 0
                          ? "Out of stock — remove to checkout"
                          : `In stock: ${liveStock}`}
                      </p>
                      {notice && (
                        <p className="mt-0.5 text-[10px] font-semibold text-rose-700">
                          {notice}
                        </p>
                      )}
                    </div>
                  </div>
                  );
                })
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-blush/60 bg-white/80 space-y-3">
                <div className="space-y-1 text-xs text-cocoa/75">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>₹{cartSubtotal.toLocaleString("en-IN")}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon Discount</span>
                      <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span>
                      {shippingCost === 0
                        ? "FREE"
                        : `₹${shippingCost.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm pt-2 border-t border-blush/40">
                  <span className="font-semibold text-espresso">Total</span>
                  <span className="font-bold text-lg text-espresso">
                    ₹{cartTotal.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => setIsCartOpen(false)}
                    className="py-3 px-4 rounded-full bg-blush-soft hover:bg-blush text-espresso text-xs font-semibold text-center transition-colors"
                  >
                    View Cart &amp; Coupons
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      void navigateToCheckoutWithHandoff({
                        isLoggedIn: Boolean(user),
                        push: (href) => router.push(href),
                        onBeforeNavigate: () => setIsCartOpen(false),
                      })
                    }
                    className="py-3 px-4 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-soft"
                  >
                    <span>Checkout</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
