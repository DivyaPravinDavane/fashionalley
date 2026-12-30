"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ShieldCheck,
  Truck,
} from "lucide-react";
import type { DbProduct } from "@/lib/catalog";
import { handleOcImageError } from "@/lib/ocImage";
import { useStore } from "@/context/StoreContext";
import { ProductCarouselRow, LastViewedCarousel } from "@/components/LastViewedCarousel";
import { navigateToCheckoutWithHandoff } from "@/lib/checkoutHandoff";

export function ProductViewClient({
  product,
  primaryCategory,
  relatedProducts,
}: {
  product: DbProduct;
  primaryCategory: { categoryId: number; name: string } | null;
  relatedProducts: DbProduct[];
}) {
  const router = useRouter();
  const {
    cart,
    user,
    cartSubtotal,
    minOrderTotal,
    setIsCartOpen,
    addToCart,
    updateQuantity,
    toggleWishlist,
    isWishlisted,
    recordViewed,
    stockByProductId,
    stockNotices,
    setProductStockNotice,
    syncProductStock,
  } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [popupOpen, setPopupOpen] = useState(false);

  const liveQty =
    stockByProductId[product.productId] ?? Math.max(0, product.quantity);
  const cartItem = cart.find((item) => item.product.productId === product.productId);
  const inCart = Boolean(cartItem);
  const displayQty = liveQty <= 0 ? 0 : Math.min(cartItem ? cartItem.quantity : quantity, liveQty);
  const stockNotice = stockNotices[product.productId];
  const wishlisted = isWishlisted(product.productId);
  const gallery = product.images.length > 0 ? product.images : [product.image];
  const thumbGallery =
    product.thumbImages && product.thumbImages.length === gallery.length
      ? product.thumbImages
      : gallery;
  const popupGallery =
    product.popupImages && product.popupImages.length === gallery.length
      ? product.popupImages
      : gallery;

  useEffect(() => {
    if (liveQty > 0 && quantity > liveQty) {
      setQuantity(liveQty);
    }
  }, [liveQty, quantity]);

  useEffect(() => {
    const syncStock = () => {
      void syncProductStock(product.productId, product.quantity);
    };

    syncStock();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") syncStock();
    }, 15000);
    window.addEventListener("focus", syncStock);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", syncStock);
    };
  }, [product.productId, product.quantity, syncProductStock]);

  useEffect(() => {
    recordViewed(product);
    fetch(`/api/products/${product.productId}/view`, { method: "POST" }).catch(
      () => {}
    );
  }, [product, recordViewed]);

  useEffect(() => {
    if (!popupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopupOpen(false);
      if (e.key === "ArrowRight")
        setActiveIndex((i) => (i + 1) % gallery.length);
      if (e.key === "ArrowLeft")
        setActiveIndex((i) => (i - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popupOpen, gallery.length]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
  };

  const handleAddToCart = async () => {
    if (inCart || liveQty <= 0) return;
    const freshStock = await syncProductStock(product.productId, liveQty);
    if (freshStock <= 0) {
      setProductStockNotice(product.productId, "This item is currently out of stock.");
      return;
    }
    const qtyToAdd = Math.min(quantity, freshStock);
    if (quantity > freshStock) {
      setQuantity(qtyToAdd);
      setProductStockNotice(
        product.productId,
        `Only ${freshStock} in stock — added ${qtyToAdd}.`
      );
    }
    addToCart({ ...product, quantity: freshStock }, qtyToAdd, false);
  };

  const handleDecreaseQty = () => {
    if (liveQty <= 0) return;
    if (cartItem) {
      const next = cartItem.quantity - 1;
      updateQuantity(product.productId, next);
      if (next <= 0) setQuantity(1);
    } else {
      setQuantity((q) => Math.max(1, q - 1));
    }
  };

  const handleIncreaseQty = async () => {
    if (liveQty <= 0) return;
    const currentQty = cartItem ? cartItem.quantity : quantity;
    const freshStock = await syncProductStock(product.productId, liveQty);
    if (freshStock <= 0) {
      if (cartItem) updateQuantity(product.productId, 0);
      setProductStockNotice(product.productId, "This item is currently out of stock.");
      return;
    }

    const desired = currentQty + 1;
    if (desired > freshStock) {
      if (cartItem) {
        updateQuantity(product.productId, freshStock);
      } else {
        setQuantity(freshStock);
      }
      setProductStockNotice(
        product.productId,
        `Only ${freshStock} in stock — updated to ${freshStock}.`
      );
      return;
    }

    if (cartItem) {
      updateQuantity(product.productId, desired);
    } else {
      setQuantity(desired);
    }
  };

  const handleBuyNow = async () => {
    if (liveQty <= 0) return;
    const freshStock = await syncProductStock(product.productId, liveQty);
    if (freshStock <= 0) {
      setProductStockNotice(product.productId, "This item is currently out of stock.");
      return;
    }
    let projectedSubtotal = cartSubtotal;
    if (!cartItem) {
      const qtyToAdd = Math.min(quantity, freshStock);
      addToCart({ ...product, quantity: freshStock }, qtyToAdd, false);
      projectedSubtotal += product.effectivePrice * qtyToAdd;
    } else if (cartItem.quantity > freshStock) {
      updateQuantity(product.productId, freshStock);
      projectedSubtotal += product.effectivePrice * (freshStock - cartItem.quantity);
    }
    if (projectedSubtotal < minOrderTotal) {
      setIsCartOpen(true);
      return;
    }
    await navigateToCheckoutWithHandoff({
      isLoggedIn: Boolean(user),
      push: (href) => router.push(href),
    });
  };

  const buildConciseSummary = (raw: string): string => {
    const plain = raw
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!plain) {
      return "Crafted by Fashion Alley with durable, skin-friendly finishes ideal for everyday styling and gifting.";
    }
    // Cut off repetitive wholesale/B2B boilerplate headings
    const cutMarkers = [
      /Product Specifications:/i,
      /Why Choose/i,
      /Nationwide B2B/i,
      /Packaging Details:/i,
      /Trade Inquiries:/i,
      /Specifications:/i,
    ];
    let core = plain;
    for (const marker of cutMarkers) {
      const idx = core.search(marker);
      if (idx > 25) {
        core = core.slice(0, idx).trim();
      }
    }
    // Remove leading duplicate product title if repeated at start
    if (core.toLowerCase().startsWith(product.name.toLowerCase())) {
      core = core.slice(product.name.length).replace(/^[\s\-–:]+/, "").trim();
    }
    // Keep up to 2 crisp sentences (~190 chars max)
    const sentences = core.match(/[^.!?]+[.!?]+/g) || [core];
    let summary = sentences.slice(0, 2).join(" ").trim();
    if (summary.length > 195) {
      summary = summary.slice(0, 190).replace(/\s+\S*$/, "") + ".";
    }
    return summary || "Crafted by Fashion Alley with durable, skin-friendly finishes for everyday styling.";
  };

  const conciseDescription = buildConciseSummary(product.description || "");

  return (
    <div className="w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-12">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-cocoa/65 mb-7 flex-wrap">
          <Link href="/" className="hover:text-espresso">
            Home
          </Link>
          {primaryCategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link
                href={`/category/${primaryCategory.categoryId}`}
                className="hover:text-espresso"
              >
                {primaryCategory.name}
              </Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-espresso font-medium truncate">{product.name}</span>
        </nav>

        {/* Product Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Photo with Hover Zoom + Extra Image Carousel Popup */}
          <div className="lg:col-span-6 space-y-4">
            <div
              onMouseEnter={() => setZoomActive(true)}
              onMouseLeave={() => setZoomActive(false)}
              onMouseMove={handleMouseMove}
              onClick={() => setPopupOpen(true)}
              className="relative aspect-square w-full rounded-3xl overflow-hidden bg-blush-soft border border-blush/60 shadow-soft cursor-zoom-in group"
            >
              <img
                src={
                  zoomActive
                    ? popupGallery[activeIndex] || gallery[activeIndex] || product.image
                    : gallery[activeIndex] || product.image
                }
                alt={product.name}
                onError={handleOcImageError}
                style={{
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: zoomActive ? "scale(1.85)" : "scale(1)",
                }}
                className="w-full h-full object-cover transition-transform duration-150 ease-out"
              />

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPopupOpen(true);
                }}
                className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory/90 backdrop-blur-sm text-espresso text-xs font-semibold shadow-card hover:bg-white transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>
                  Zoom &amp; Gallery ({gallery.length})
                </span>
              </button>

              {product.discountPercent > 0 && (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-espresso text-ivory text-xs font-semibold">
                  {product.discountPercent}% OFF
                </span>
              )}
            </div>

            {/* Extra Image Thumbnails */}
            {gallery.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 transition-all bg-blush-soft ${
                      activeIndex === idx
                        ? "border-espresso shadow-card"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={thumbGallery[idx] || img}
                      alt={`${product.name} ${idx + 1}`}
                      onError={handleOcImageError}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Info, Actions, Description */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                {primaryCategory && (
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-espresso/65">
                    {primaryCategory.name}
                  </span>
                )}
                {product.model && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-blush-soft text-espresso font-medium">
                    SKU: {product.model}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    liveQty <= 0
                      ? "text-rose-700"
                      : liveQty <= 5
                        ? "text-amber-700"
                        : "text-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {liveQty <= 0
                    ? "Out of Stock"
                    : liveQty <= 5
                      ? `Only ${liveQty} left in stock`
                      : `In Stock (${liveQty} available)`}
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl text-espresso leading-tight">
                {product.name}
              </h1>
            </div>

            {/* Price */}
            <div className="p-4 rounded-2xl bg-white/85 border border-blush/50 flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold text-espresso">
                    ₹{product.effectivePrice.toLocaleString("en-IN")}
                  </span>
                  {product.specialPrice !== null &&
                    product.specialPrice < product.price && (
                      <span className="text-base text-cocoa/45 line-through">
                        ₹{product.price.toLocaleString("en-IN")}
                      </span>
                    )}
                </div>
                <p className="text-[11px] text-cocoa/60 mt-0.5">
                  Exclusive of 5% GST · Dispatched from Fashion Alley Studio
                </p>
              </div>
            </div>

            {/* Quantity + Add to Cart + Buy Now */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-full border border-blush bg-white px-2 py-1.5 shadow-xs">
                  <button
                    type="button"
                    disabled={liveQty <= 0 || (!cartItem && displayQty <= 1)}
                    onClick={handleDecreaseQty}
                    className="p-2 text-espresso hover:bg-blush-soft rounded-full disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold text-espresso tabular-nums">
                    {displayQty}
                  </span>
                  <button
                    type="button"
                    disabled={liveQty <= 0}
                    onClick={handleIncreaseQty}
                    className="p-2 text-espresso hover:bg-blush-soft rounded-full disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <motion.button
                  whileTap={{ scale: liveQty <= 0 ? 1 : 0.98 }}
                  type="button"
                  disabled={liveQty <= 0}
                  onClick={handleAddToCart}
                  className={`flex-1 py-3.5 px-6 rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors border ${
                    liveQty <= 0
                      ? "bg-blush-soft/50 text-cocoa/55 border-blush/50 cursor-not-allowed"
                      : inCart
                        ? "bg-espresso text-ivory border-espresso"
                        : "bg-blush-soft hover:bg-blush text-espresso border-blush"
                  }`}
                >
                  {liveQty <= 0 ? (
                    <span>Out of Stock</span>
                  ) : inCart ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Cart</span>
                    </>
                  )}
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => toggleWishlist(product.productId)}
                  aria-label="Wishlist"
                  className="p-3.5 rounded-full bg-white border border-blush hover:bg-blush-soft text-espresso"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      wishlisted ? "fill-[#C96B6B] text-[#C96B6B]" : "text-espresso"
                    }`}
                  />
                </motion.button>
              </div>

              <motion.button
                whileTap={{ scale: liveQty <= 0 ? 1 : 0.99 }}
                type="button"
                disabled={liveQty <= 0}
                onClick={handleBuyNow}
                className="w-full py-4 px-8 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] transition-all shadow-soft disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {liveQty <= 0
                  ? "Currently Out of Stock"
                  : `Buy Now · ₹${(product.effectivePrice * displayQty).toLocaleString("en-IN")}`}
              </motion.button>

              {stockNotice && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-200">
                  {stockNotice}
                </p>
              )}
            </div>

            {/* Trust Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-white/80 border border-blush/50 flex items-center gap-2.5 text-xs">
                <Truck className="w-4 h-4 text-espresso shrink-0" />
                <span>Free Shipping above ₹10,000 · Flat ₹300</span>
              </div>
              <div className="p-3 rounded-2xl bg-white/80 border border-blush/50 flex items-center gap-2.5 text-xs">
                <ShieldCheck className="w-4 h-4 text-espresso shrink-0" />
                <span>Razorpay Verified Online Checkout</span>
              </div>
            </div>

            {/* Description (Concise Summary) */}
            <div className="pt-4 border-t border-blush/60">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-espresso mb-2">
                About This Piece
              </h2>
              <p className="text-sm text-cocoa/85 leading-relaxed">
                {conciseDescription}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-espresso/80">
                <span className="px-3 py-1 rounded-full bg-blush-soft/70">
                  Brand: Fashion Alley
                </span>
                {primaryCategory && (
                  <span className="px-3 py-1 rounded-full bg-blush-soft/70">
                    {primaryCategory.name}
                  </span>
                )}
                <span className="px-3 py-1 rounded-full bg-blush-soft/70">
                  Skin-Safe &amp; Lightweight
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products Carousel */}
      <ProductCarouselRow title="Related Products" products={relatedProducts} />

      {/* Last Viewed Carousel */}
      <LastViewedCarousel excludeProductId={product.productId} />

      {/* Extra Image Carousel Popup (Lightbox Modal) */}
      <AnimatePresence>
        {popupOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPopupOpen(false)}
            className="fixed inset-0 z-50 bg-espresso/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full bg-ivory rounded-3xl p-4 sm:p-6 shadow-luxe"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-blush/60">
                <h3 className="font-serif text-lg text-espresso truncate pr-4">
                  {product.name} ({activeIndex + 1} / {gallery.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setPopupOpen(false)}
                  className="p-2 rounded-full bg-blush-soft hover:bg-blush text-espresso"
                  aria-label="Close popup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative aspect-square max-h-[68vh] mx-auto rounded-2xl overflow-hidden bg-blush-soft flex items-center justify-center">
                <img
                  src={popupGallery[activeIndex] || gallery[activeIndex] || product.image}
                  alt={product.name}
                  onError={handleOcImageError}
                  className="w-full h-full object-contain"
                />

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((i) => (i - 1 + gallery.length) % gallery.length)
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-espresso/60 hover:bg-espresso text-ivory flex items-center justify-center"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIndex((i) => (i + 1) % gallery.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-espresso/60 hover:bg-espresso text-ivory flex items-center justify-center"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2.5 overflow-x-auto">
                  {gallery.map((img, idx) => (
                    <button
                      key={`modal-${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${
                        activeIndex === idx ? "border-espresso" : "border-transparent opacity-60"
                      }`}
                    >
                      <img
                        src={thumbGallery[idx] || img}
                        alt=""
                        onError={handleOcImageError}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
