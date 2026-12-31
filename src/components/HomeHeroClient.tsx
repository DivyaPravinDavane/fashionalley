"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import type { DbHeroBannerSlide, DbProduct } from "@/lib/catalog";
import { handleOcImageError } from "@/lib/ocImage";

interface HeroSlide {
  id: string;
  tag: string;
  titleLine1: string;
  titleItalic: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  archImage: string;
  archPosition: string;
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    id: "everyday-sparkle",
    tag: "NEW SEASON · FASHION ALLEY",
    titleLine1: "A little sparkle,",
    titleItalic: "every day.",
    subtitle:
      "Discover Korean-inspired hair claws, satin scrunchies, luminous pearls, and curated accessories crafted to tell your story.",
    ctaLabel: "SHOP NEW ARRIVALS",
    ctaHref: "/search",
    secondaryLabel: "EXPLORE WOMEN",
    secondaryHref: "/category/78",
    archImage: "/images/hero-model-real.jpg?v=2",
    archPosition: "object-[50%_20%]",
  },
  {
    id: "effortless-grace",
    tag: "SIGNATURE COLLECTION",
    titleLine1: "Effortless grace,",
    titleItalic: "styled for you.",
    subtitle:
      "Sculpted clutches, pearl-accented pins, and golden hair accessories designed for workdays, brunches, and celebrations.",
    ctaLabel: "SHOP HAIR CLAWS",
    ctaHref: "/category/66",
    secondaryLabel: "PREMIUM EDIT",
    secondaryHref: "/category/111",
    archImage: "/images/hero-antitarnish.jpg?v=2",
    archPosition: "object-[50%_62%]",
  },
  {
    id: "gifting-edit",
    tag: "GIFT COMBOS & SETS",
    titleLine1: "Thoughtful gifts,",
    titleItalic: "beautifully curated.",
    subtitle:
      "Delight someone special with our ready-to-gift combos, ribbon-accented sets, and playful kids collections.",
    ctaLabel: "EXPLORE GIFT COMBOS",
    ctaHref: "/category/110",
    secondaryLabel: "SHOP KIDS",
    secondaryHref: "/category/77",
    archImage: "/images/banner-story.jpg?v=2",
    archPosition: "object-[74%_50%]",
  },
];

function splitBannerTitle(rawTitle: string): { line1: string; italic: string } {
  const clean = rawTitle.trim();
  if (!clean) return { line1: "", italic: "" };

  // 1. Explicit "|" separator (e.g. "Effortless grace, | styled for you.")
  if (clean.includes("|")) {
    const [first, ...rest] = clean.split("|");
    return { line1: first.trim(), italic: rest.join(" ").trim() };
  }

  // 2. Comma split (e.g. "Effortless grace, styled for you.")
  const commaIdx = clean.indexOf(",");
  if (commaIdx > 0 && commaIdx < clean.length - 1) {
    return {
      line1: clean.slice(0, commaIdx + 1).trim(),
      italic: clean.slice(commaIdx + 1).trim(),
    };
  }

  // 3. Multi-word split into two balanced lines (line 1 normal serif, line 2 italic serif)
  const words = clean.split(/\s+/);
  if (words.length >= 3) {
    const mid = Math.ceil(words.length / 2);
    return {
      line1: words.slice(0, mid).join(" "),
      italic: words.slice(mid).join(" "),
    };
  }

  return { line1: clean, italic: "" };
}

export function HomeHeroClient({
  featuredProducts,
  bannerSlides = [],
}: {
  featuredProducts: DbProduct[];
  bannerSlides?: DbHeroBannerSlide[];
}) {
  const slides: HeroSlide[] =
    bannerSlides.length > 0
      ? bannerSlides.map((b, idx) => {
          const base = DEFAULT_SLIDES[idx % DEFAULT_SLIDES.length];
          const { line1, italic } = splitBannerTitle(b.title);
          const safeLink =
            b.link && (b.link.startsWith("/") || b.link.startsWith("http"))
              ? b.link
              : base.ctaHref;
          return {
            ...base,
            id: `oc-banner-${b.bannerImageId}`,
            titleLine1: line1 || base.titleLine1,
            titleItalic: line1 ? italic : base.titleItalic,
            ctaHref: safeLink,
            archImage: b.image || base.archImage,
          };
        })
      : DEFAULT_SLIDES;

  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => {
      setActive((p) => (p + 1) % slides.length);
    }, 6500);
    return () => clearInterval(t);
  }, [slides.length]);

  const current = slides[active % slides.length] || slides[0];
  const cardA = featuredProducts[(active % slides.length) * 2] || featuredProducts[0];
  const cardB = featuredProducts[(active % slides.length) * 2 + 1] || featuredProducts[1];

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#FFF9F5] via-[#F7E5E0] to-[#EED2CC] border-b border-blush/50">
      {/* Animated Soft Ambient Glow Orbs */}
      <motion.div
        animate={{ y: [0, -18, 0], x: [0, 12, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 rounded-full bg-blush/45 blur-3xl"
      />
      <motion.div
        animate={{ y: [0, 20, 0], x: [0, -14, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -bottom-24 right-10 w-[420px] h-[420px] rounded-full bg-champagne/25 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-12 lg:py-16 min-h-[500px] lg:min-h-[560px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
        {/* Left: Editorial Typography */}
        <div className="lg:col-span-6 z-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            >
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/75 backdrop-blur-xs border border-blush/60 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-espresso shadow-xs">
                <span>{current.tag}</span>
              </span>

              <h1 className="mt-5 font-serif text-4xl sm:text-5xl lg:text-[60px] font-normal text-espresso leading-[1.06] tracking-tight">
                {current.titleLine1}
                {current.titleItalic && (
                  <>
                    <br />
                    <span className="italic font-normal text-espresso/95">
                      {current.titleItalic}
                    </span>
                  </>
                )}
                <svg
                  viewBox="0 0 24 24"
                  className="inline-block w-6 h-6 ml-3 -mt-3 text-champagne fill-champagne sparkle-pulse"
                  aria-hidden="true"
                >
                  <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
                </svg>
              </h1>

              <p className="mt-4 text-sm sm:text-base lg:text-[17px] text-cocoa/80 leading-relaxed max-w-lg">
                {current.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href={current.ctaHref}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-[0.14em] shadow-soft hover:shadow-luxe hover:-translate-y-0.5 transition-all"
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href={current.secondaryHref}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/80 hover:bg-white border border-blush text-espresso text-xs font-semibold uppercase tracking-[0.12em] transition-all"
                >
                  <span>{current.secondaryLabel}</span>
                </Link>
              </div>

              <div className="mt-9 pt-6 border-t border-espresso/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11.5px] font-medium text-cocoa/70">
                <span>✦ 2,400+ Curated Pieces</span>
                <span>✦ Women · Kids · Gift Combos</span>
                <span>✦ Razorpay Instant Checkout</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right: Arch Editorial Frame + Floating Live Product Spotlights */}
        <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end">
          <div className="relative w-full max-w-[460px]">
            {/* Decorative thin offset arch border */}
            <motion.div
              animate={{ rotate: [0, 1.2, 0] }}
              transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -inset-3 rounded-t-[200px] rounded-b-[32px] border border-champagne/45 pointer-events-none"
            />

            {/* Main Arch Photo */}
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.55 }}
                className="relative aspect-[4/4.3] w-full rounded-t-[200px] rounded-b-[28px] overflow-hidden border-[5px] border-white shadow-luxe bg-blush-soft"
              >
                <img
                  src={current.archImage}
                  alt={current.titleLine1}
                  className={`w-full h-full object-cover ${current.archPosition}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/20 via-transparent to-transparent" />
              </motion.div>
            </AnimatePresence>

            {/* Floating Live DB Product Card 1 (Bottom Left) */}
            {cardA && (
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                className="hidden sm:block absolute -left-8 bottom-8 z-20 w-48"
              >
                <Link
                  href={`/product/${cardA.productId}`}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-ivory/95 backdrop-blur-md border border-blush/70 shadow-luxe hover:scale-[1.03] transition-transform"
                >
                  <img
                    src={cardA.image}
                    alt={cardA.name}
                    onError={handleOcImageError}
                    className="w-12 h-12 rounded-xl object-cover bg-blush-soft shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-espresso line-clamp-1">
                      {cardA.name}
                    </p>
                    <p className="text-xs font-bold text-espresso mt-0.5">
                      ₹{cardA.effectivePrice.toLocaleString("en-IN")}
                    </p>
                  </div>
                </Link>
              </motion.div>
            )}

            {/* Floating Live DB Product Card 2 (Top Right) */}
            {cardB && (
              <motion.div
                animate={{ y: [0, 8, 0] }}
                transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
                className="hidden sm:block absolute -right-4 top-10 z-20 w-48"
              >
                <Link
                  href={`/product/${cardB.productId}`}
                  className="flex items-center gap-3 p-2.5 rounded-2xl bg-ivory/95 backdrop-blur-md border border-blush/70 shadow-luxe hover:scale-[1.03] transition-transform"
                >
                  <img
                    src={cardB.image}
                    alt={cardB.name}
                    onError={handleOcImageError}
                    className="w-12 h-12 rounded-xl object-cover bg-blush-soft shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="text-[9.5px] uppercase tracking-wider font-semibold text-champagne">
                      Trending
                    </span>
                    <p className="text-[11px] font-semibold text-espresso line-clamp-1">
                      {cardB.name}
                    </p>
                    <p className="text-xs font-bold text-espresso">
                      ₹{cardB.effectivePrice.toLocaleString("en-IN")}
                    </p>
                  </div>
                </Link>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Controls & Dots */}
      <div className="relative z-20 max-w-7xl mx-auto px-6 sm:px-10 pb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === active ? "w-7 bg-espresso" : "w-2 bg-espresso/25 hover:bg-espresso/50"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActive((p) => (p - 1 + slides.length) % slides.length)
            }
            aria-label="Previous hero slide"
            className="w-9 h-9 rounded-full bg-white/80 hover:bg-white border border-blush flex items-center justify-center text-espresso shadow-xs transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActive((p) => (p + 1) % slides.length)}
            aria-label="Next hero slide"
            className="w-9 h-9 rounded-full bg-white/80 hover:bg-white border border-blush flex items-center justify-center text-espresso shadow-xs transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
