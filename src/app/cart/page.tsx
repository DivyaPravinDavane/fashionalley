"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  Truck,
  Tag,
  X,
  ArrowRight,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { handleOcImageError } from "@/lib/ocImage";
import { navigateToCheckoutWithHandoff } from "@/lib/checkoutHandoff";

interface CouponSummary {
  couponId: number;
  name: string;
  code: string;
  type: string;
  discount: number;
  freeShipping: boolean;
  minTotal: number;
}

export default function CartPage() {
  const router = useRouter();
  const {
    cart,
    user,
    cartSubtotal,
    shippingCost,
    discountAmount,
    cartTotal,
    shippingConfig,
    appliedCoupon,
    updateQuantity,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    refreshCart,
    stockByProductId,
    stockNotices,
    setProductStockNotice,
    syncProductStock,
  } = useStore();

  const [couponInput, setCouponInput] = useState("");
  const [couponFeedback, setCouponFeedback] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<CouponSummary[]>([]);

  useEffect(() => {
    void refreshCart();
    fetch("/api/cart/shipping")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.coupons)) setAvailableCoupons(d.coupons);
      })
      .catch(() => {});
  }, [refreshCart]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCoupon(couponInput.trim());
    setCouponFeedback({ ok: res.valid, msg: res.message });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      <div className="mb-8">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
          FASHION ALLEY CART
        </span>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-espresso">
          Shopping Cart
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="max-w-md mx-auto py-16 px-6 rounded-3xl bg-white/80 border border-blush/50 text-center shadow-card">
          <div className="w-16 h-16 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso mb-4">
            <ShoppingBag className="w-7 h-7 stroke-[1.5]" />
          </div>
          <h2 className="font-serif text-2xl text-espresso mb-2">
            Your shopping cart is empty
          </h2>
          <p className="text-sm text-cocoa/70 mb-6">
            Explore our latest hair claws, scrunchies, and curated gift combos.
          </p>
          <Link
            href="/search"
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
          >
            <span>Browse Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            {cart.map(({ product, quantity }) => {
              const liveStock = stockByProductId[product.productId] ?? Math.max(0, product.quantity);
              const notice = stockNotices[product.productId];
              const handleCartIncrease = async () => {
                const freshStock = await syncProductStock(product.productId, liveStock);
                if (freshStock <= 0) {
                  updateQuantity(product.productId, 0);
                  setProductStockNotice(product.productId, "This item is out of stock.");
                  return;
                }
                const desired = quantity + 1;
                if (desired > freshStock) {
                  updateQuantity(product.productId, freshStock);
                  setProductStockNotice(
                    product.productId,
                    `Only ${freshStock} in stock — updated to ${freshStock}.`
                  );
                  return;
                }
                updateQuantity(product.productId, desired);
              };

              return (
              <div
                key={product.productId}
                className="flex flex-row items-start sm:items-center gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-white/90 border border-blush/50 shadow-card"
              >
                <Link
                  href={`/product/${product.productId}`}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-blush-soft shrink-0"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    onError={handleOcImageError}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/product/${product.productId}`}
                      className="font-serif text-base sm:text-lg text-espresso hover:underline line-clamp-2"
                    >
                      {product.name}
                    </Link>
                    {product.model && (
                      <p className="text-[11px] sm:text-xs text-cocoa/60 mt-0.5 truncate">
                        SKU: {product.model}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-espresso">
                        ₹{product.effectivePrice.toLocaleString("en-IN")}
                      </span>
                      {product.specialPrice !== null &&
                        product.specialPrice < product.price && (
                          <span className="text-xs text-cocoa/45 line-through">
                            ₹{product.price.toLocaleString("en-IN")}
                          </span>
                        )}
                      <span
                        className={`text-[11px] font-semibold ${
                          liveStock <= 0
                            ? "text-rose-700"
                            : liveStock <= 5
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {liveStock <= 0 ? "· Out of stock" : `· In stock: ${liveStock}`}
                      </span>
                    </div>
                    {notice && (
                      <p className="mt-1 text-[11px] font-semibold text-rose-700">
                        {notice}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 pt-1 sm:pt-0 border-t border-blush/35 sm:border-0">
                    <div className="inline-flex items-center rounded-full border border-blush bg-ivory px-1.5 sm:px-2 py-0.5 sm:py-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.productId, quantity - 1)}
                        className="p-1 text-espresso"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 sm:px-3 text-xs font-bold text-espresso">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        disabled={liveStock <= 0}
                        onClick={() => void handleCartIncrease()}
                        className="p-1 text-espresso disabled:opacity-35 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right min-w-[60px] sm:min-w-[74px]">
                      <div className="text-sm font-bold text-espresso">
                        ₹{(product.effectivePrice * quantity).toLocaleString("en-IN")}
                      </div>
                      {liveStock <= 0 ? (
                        <p className="text-[10px] font-semibold text-rose-700">Out of stock</p>
                      ) : (
                        <p
                          className={`text-[10px] font-medium ${
                            quantity > liveStock || liveStock <= 5
                              ? "text-amber-700"
                              : "text-cocoa/60"
                          }`}
                        >
                          Stock: {liveStock}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(product.productId)}
                      className="p-1.5 sm:p-2 text-cocoa/45 hover:text-espresso"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>

          {/* Right: Coupon & Shipping Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 sm:p-7 rounded-3xl bg-white/90 border border-blush/60 shadow-soft space-y-5">
              <h2 className="font-serif text-2xl text-espresso">
                Coupon &amp; Shipping Summary
              </h2>

              {/* Coupon Form */}
              <div className="space-y-2.5">
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-ivory border border-blush">
                    <Tag className="w-3.5 h-3.5 text-espresso/60 shrink-0" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter coupon code"
                      className="w-full bg-transparent text-xs text-espresso placeholder:text-cocoa/45 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-blush-soft hover:bg-blush text-espresso text-xs font-semibold transition-colors"
                  >
                    Apply
                  </button>
                </form>

                {appliedCoupon && (
                  <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    <span>{appliedCoupon.message}</span>
                    <button
                      type="button"
                      onClick={() => {
                        removeCoupon();
                        setCouponFeedback(null);
                      }}
                      className="p-0.5 hover:opacity-70"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {couponFeedback && !couponFeedback.ok && (
                  <p className="text-xs text-rose-700 px-1">{couponFeedback.msg}</p>
                )}

                {availableCoupons.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] text-cocoa/60 mb-1.5">
                      Available DB Coupons:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {availableCoupons.map((c) => (
                        <button
                          key={c.couponId}
                          type="button"
                          onClick={() => setCouponInput(c.code)}
                          className="px-2.5 py-1 rounded-full bg-blush-soft/70 hover:bg-blush text-[11px] font-medium text-espresso"
                        >
                          {c.code}
                          {c.minTotal > 0 ? ` (Min ₹${c.minTotal.toLocaleString("en-IN")})` : ""}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Shipping Rates Box */}
              <div className="p-4 rounded-2xl bg-blush-soft/65 border border-blush text-xs space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-espresso">
                  <Truck className="w-4 h-4" />
                  <span>Shipping Rates</span>
                </div>
                <p className="text-cocoa/80">
                  • Flat Shipping Rate: ₹{shippingConfig.flatCost.toLocaleString("en-IN")}
                  {shippingConfig.freeEnabled && (
                    <>
                      <br />• Free Shipping on orders ₹
                      {shippingConfig.freeTotal.toLocaleString("en-IN")}+
                    </>
                  )}
                </p>
              </div>

              {/* Totals */}
              <div className="space-y-2.5 text-sm border-t border-blush/50 pt-4">
                <div className="flex justify-between text-cocoa/80">
                  <span>Sub-Total</span>
                  <span className="font-medium text-espresso">
                    ₹{cartSubtotal.toLocaleString("en-IN")}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between text-cocoa/80">
                  <span>Shipping</span>
                  <span className="font-medium text-espresso">
                    {shippingCost === 0
                      ? "FREE"
                      : `₹${shippingCost.toLocaleString("en-IN")}`}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-blush/60 text-base font-bold text-espresso">
                  <span>Total</span>
                  <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  void navigateToCheckoutWithHandoff({
                    isLoggedIn: Boolean(user),
                    push: (href) => router.push(href),
                  })
                }
                className="w-full py-4 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors shadow-soft"
              >
                <span>Proceed to One-Form Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
