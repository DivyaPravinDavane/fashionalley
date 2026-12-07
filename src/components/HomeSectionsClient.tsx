"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { DbCategory, DbFeaturedModule, DbProduct } from "@/lib/catalog";
import { handleOcImageError } from "@/lib/ocImage";
import { DbProductCard } from "@/components/DbProductCard";
import { ProductCarouselRow, LastViewedCarousel } from "@/components/LastViewedCarousel";
import { NewsletterSection } from "@/components/NewsletterSection";

function SectionTitle({
  title,
  eyebrow,
}: {
  title: string;
  eyebrow?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.4 }}
      className="text-center mb-8"
    >
      {eyebrow && (
        <span className="block text-[10.5px] font-semibold uppercase tracking-[0.24em] text-cocoa/60 mb-1.5">
          {eyebrow}
        </span>
      )}
      <div className="flex items-center justify-center gap-4 sm:gap-6">
        <div className="h-[1px] flex-1 max-w-[160px] bg-blush" />
        <h2 className="font-serif italic text-2xl sm:text-[30px] text-espresso font-normal tracking-tight">
          {title}
        </h2>
        <div className="h-[1px] flex-1 max-w-[160px] bg-blush" />
      </div>
    </motion.div>
  );
}

export function HomeSectionsClient({
  categories,
  subcategories,
  popularProducts,
  latestProducts,
  featuredModules = [],
}: {
  categories: DbCategory[];
  subcategories: DbCategory[];
  popularProducts: DbProduct[];
  latestProducts: DbProduct[];
  featuredModules?: DbFeaturedModule[];
}) {
  return (
    <div className="w-full">
      {/* 1. Category Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-14 pb-6">
        <SectionTitle eyebrow="CURATED COLLECTIONS" title="Shop by Category" />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
          {categories.map((cat, idx) => (
            <motion.div
              key={cat.categoryId}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.38, delay: idx * 0.06 }}
              whileHover={{ y: -4 }}
            >
              <Link
                href={`/category/${cat.categoryId}`}
                className="group block rounded-2xl bg-white/85 p-2.5 border border-blush/45 shadow-card hover:shadow-soft transition-all duration-300"
              >
                <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-blush-soft">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    onError={handleOcImageError}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="pt-3 pb-1.5 text-center">
                  <span className="block font-serif text-base font-medium text-espresso group-hover:underline underline-offset-4">
                    {cat.name}
                  </span>
                  <span className="text-[11px] text-cocoa/60">
                    {cat.productCount} designs
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 2. New Arrivals (In-Stock Only) 4-Column Product Grid */}
      {latestProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
          <SectionTitle eyebrow="JUST LANDED" title="New Arrivals" />

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {latestProducts.slice(0, 8).map((product, idx) => (
              <DbProductCard key={product.productId} product={product} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* 2b. Dynamic OpenCart Featured Modules (e.g. module_id 28, 424) */}
      {featuredModules.map((mod) => (
        <section
          key={mod.moduleId}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10"
        >
          <SectionTitle eyebrow="FEATURED SELECTION" title={mod.name} />

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {mod.products.map((product, idx) => (
              <DbProductCard
                key={`${mod.moduleId}-${product.productId}`}
                product={product}
                index={idx}
              />
            ))}
          </div>
        </section>
      ))}

      {/* 3. Luxury Editorial Ribbon Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#F6DFDB] via-[#F2D3CE] to-[#EFC9C3] border border-blush shadow-soft min-h-[230px] sm:min-h-[260px] flex items-center"
        >
          <div className="absolute inset-0">
            <img
              src="/images/banner-story.jpg?v=2"
              alt="Your style. Your story. Fashion Alley Gift Collection"
              className="w-full h-full object-cover object-right opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F6DFDB] via-[#F6DFDB]/90 sm:via-[#F6DFDB]/65 to-transparent" />
          </div>

          <div className="relative z-10 w-full px-8 sm:px-12 lg:px-14 py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <h2 className="font-serif italic text-3xl sm:text-4xl lg:text-[44px] text-espresso leading-[1.12]">
                Your style.
                <br />
                <span className="inline-flex items-center gap-2">
                  Your story.
                  <svg
                    viewBox="0 0 24 24"
                    className="w-6 h-6 text-espresso/80 fill-none stroke-current stroke-[1.6]"
                    aria-hidden="true"
                  >
                    <path d="M12 20.5s-7-4.5-9.2-8.5C1.1 8.8 3.2 5 6.7 5c2 0 3.7 1.1 4.6 2.6C12.2 6.1 13.9 5 15.9 5c3.5 0 5.6 3.8 3.9 7-2.2 4-9.8 8.5-9.8 8.5z" />
                  </svg>
                </span>
              </h2>
              <p className="mt-3 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-cocoa/80">
                MADE TO SHINE, MADE FOR YOU ♡
              </p>
            </div>

            <Link
              href="/category/110"
              className="self-start sm:self-end inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-[0.12em] hover:bg-cocoa transition-all shadow-soft hover:-translate-y-0.5"
            >
              <span>EXPLORE GIFT COMBOS</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* 4. Everyone's Favorites Horizontal Carousel */}
      <ProductCarouselRow title="Everyone's Favorites" products={popularProducts} />

      {/* 5. Explore SubCategories Grid */}
      {subcategories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
          <SectionTitle eyebrow="FIND YOUR VIBE" title="Shop by SubCategory" />

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {subcategories
              .filter((s) => s.productCount > 0)
              .slice(0, 12)
              .map((sub, idx) => (
                <motion.div
                  key={sub.categoryId}
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.25) }}
                  whileHover={{ y: -3 }}
                >
                  <Link
                    href={`/category/${sub.categoryId}`}
                    className="group rounded-2xl bg-white/85 p-2.5 border border-blush/40 shadow-xs hover:shadow-soft transition-all flex flex-col items-center text-center"
                  >
                    <div className="aspect-square w-full rounded-xl overflow-hidden bg-blush-soft mb-2.5">
                      <img
                        src={sub.image}
                        alt={sub.name}
                        loading="lazy"
                        onError={handleOcImageError}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <span className="font-sans text-xs font-semibold text-espresso line-clamp-1 group-hover:underline">
                      {sub.name}
                    </span>
                    <span className="text-[10.5px] text-cocoa/55 pb-1">
                      {sub.productCount} items
                    </span>
                  </Link>
                </motion.div>
              ))}
          </div>
        </section>
      )}

      {/* 6. Dual Editorial Feature Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45 }}
            className="group relative rounded-3xl overflow-hidden bg-blush-soft border border-blush/60 shadow-card min-h-[240px] flex items-center"
          >
            <img
              src="/images/banner-antitarnish.jpg?v=2"
              alt="Women's Hair & Style Edit"
              className="absolute inset-0 w-full h-full object-cover object-left transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#F7E5E1] via-[#F7E5E1]/90 to-transparent" />
            <div className="relative z-10 ml-auto w-full sm:w-[58%] p-7 sm:p-9">
              <h3 className="font-serif text-2xl sm:text-3xl text-espresso leading-tight">
                Women&apos;s Hair
                <br />
                &amp; Style Edit
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-cocoa/80 leading-relaxed">
                Claws, satin scrunchies, banana clips &amp; pearl pins made for everyday poise.
              </p>
              <Link
                href="/category/78"
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-espresso text-ivory text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-cocoa transition-colors shadow-xs"
              >
                <span>SHOP WOMEN</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="group relative rounded-3xl overflow-hidden bg-blush-soft border border-blush/60 shadow-card min-h-[240px] flex items-center"
          >
            <img
              src="/images/banner-gifting.jpg?v=2"
              alt="Fashion Alley Gifting & Kids Combos"
              className="absolute inset-0 w-full h-full object-cover object-left transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-l from-[#F7E5E1] via-[#F7E5E1]/90 to-transparent" />
            <div className="relative z-10 ml-auto w-full sm:w-[58%] p-7 sm:p-9">
              <h3 className="font-serif text-2xl sm:text-3xl text-espresso leading-tight">
                Gifting &amp; Kids
                <br />
                Combos
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-cocoa/80 leading-relaxed">
                Playful hair sets, pastel tic-tac clips &amp; curated gift packs ready to delight.
              </p>
              <Link
                href="/category/110"
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-espresso text-ivory text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-cocoa transition-colors shadow-xs"
              >
                <span>EXPLORE GIFTS</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.div>
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            href="/search"
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-[0.12em] hover:bg-cocoa transition-colors shadow-soft"
          >
            <span>Browse All 2,400+ Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 7. Last Viewed Carousel */}
      <LastViewedCarousel />

      {/* 8. Newsletter */}
      <NewsletterSection />
    </div>
  );
}
