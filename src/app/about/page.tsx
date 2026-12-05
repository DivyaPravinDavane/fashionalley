"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Sparkles, Droplets, HeartHandshake, Users, ArrowRight } from "lucide-react";

const PILLARS = [
  {
    icon: Sparkles,
    title: "With Love from Korea",
    text: "Drawing inspiration from Korean fashion, we curate diverse and bold silhouettes—embracing elegance and everyday affordability.",
  },
  {
    icon: Users,
    title: "100% Women-Led Team",
    text: "Born from a bedroom startup into a 20+ member studio that is 100% staffed by women, championing empowerment in action.",
  },
  {
    icon: Droplets,
    title: "Anti-Tarnish & Skin-Safe",
    text: "Nickel-free, lead-free, and waterproof 18k PVD stainless steel pieces crafted to keep their shine without irritating sensitive skin.",
  },
  {
    icon: HeartHandshake,
    title: "3 Lakh+ D2C & 1M+ Community",
    text: "Loved by over 3 Lakh direct customers and over 1M+ shoppers across India's favourite fashion marketplaces.",
  },
];

export default function AboutPage() {
  return (
    <div className="w-full">
      {/* Hero */}
      <section className="bg-gradient-to-r from-blush-soft via-[#F7E7E3] to-ivory border-b border-blush/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/70">
              OUR STORY · FASHION ALLEY
            </span>
            <h1 className="mt-3 font-serif text-4xl sm:text-5xl text-espresso leading-tight">
              From a bedroom dream to a 100% women-powered jewellery house.
            </h1>
            <div className="mt-5 space-y-3.5 text-sm sm:text-[15px] text-cocoa/85 leading-relaxed">
              <p>
                After eight years as a software engineer, Founder &amp; CEO <strong>Sangeeta Dudeja</strong> started Fashion Alley from her bedroom with one childhood passion: redefining everyday jewellery so women can express their individuality without limits.
              </p>
              <p>
                Drawing inspiration from Korean fashion, we curate dainty bows, luminous pearls, and waterproof anti-tarnish staples that celebrate confidence and affordability—now powered by a 20+ member team that is <strong>100% staffed by women</strong>.
              </p>
              <p className="font-serif italic text-espresso text-base pt-1">
                &ldquo;Join us as we celebrate individuality, empower women, and illuminate the world, one piece at a time.&rdquo;
                <span className="block not-italic font-sans text-xs text-cocoa/70 mt-1">
                  — With Love, Sangeeta Dudeja (Founder &amp; CEO of Fashion Alley)
                </span>
              </p>
            </div>
            <div className="mt-7">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-cocoa transition-colors shadow-soft"
              >
                <span>Explore the Collection</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden border-4 border-white shadow-luxe aspect-[4/3] bg-blush-soft">
            <img
              src="/images/banner-story.jpg?v=2"
              alt="Fashion Alley keepsake gift box and jewellery collection"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Four Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16">
        <div className="text-center max-w-xl mx-auto mb-12">
          <h2 className="font-serif italic text-3xl text-espresso">
            The Fashion Alley Promise
          </h2>
          <p className="mt-2 text-sm text-cocoa/75">
            Korean-inspired craftsmanship, fair everyday pricing, and women-led care in every box.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PILLARS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="p-6 rounded-3xl bg-white/85 border border-blush/50 shadow-card"
              >
                <div className="w-11 h-11 rounded-2xl bg-blush-soft flex items-center justify-center text-espresso mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-xl text-espresso mb-2">{item.title}</h3>
                <p className="text-xs sm:text-sm text-cocoa/75 leading-relaxed">
                  {item.text}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
