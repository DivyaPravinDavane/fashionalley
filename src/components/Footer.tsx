import Link from "next/link";
import {
  Gem,
  Instagram,
  Youtube,
  Facebook,
  ShieldCheck,
  Truck,
  Sparkles,
  HeartHandshake,
  ArrowUpRight,
} from "lucide-react";
import type { DbInformationPage } from "@/lib/catalog";

const PROMISES = [
  {
    icon: Sparkles,
    title: "2,400+ Designs",
    sub: "Curated Korean & trendy styles",
  },
  {
    icon: ShieldCheck,
    title: "Razorpay Secured",
    sub: "UPI, Cards & NetBanking",
  },
  {
    icon: Truck,
    title: "Pan-India Dispatch",
    sub: "Free shipping ₹10,000+",
  },
  {
    icon: HeartHandshake,
    title: "6,800+ Customers",
    sub: "Trusted across India",
  },
];

export function Footer({
  informationPages,
}: {
  informationPages: DbInformationPage[];
}) {
  return (
    <footer className="w-full mt-16 lg:mt-20 pb-16 lg:pb-0 bg-gradient-to-b from-[#F9EBE7] via-[#F4DDD8] to-[#EED2CC] border-t border-champagne/35 text-cocoa">
      {/* Top Luxury Promise Strip */}
      <div className="border-b border-espresso/10 bg-white/35 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          {PROMISES.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-ivory border border-blush/70 flex items-center justify-center text-espresso shadow-xs shrink-0">
                  <Icon className="w-4 h-4 stroke-[1.7]" />
                </div>
                <div>
                  <p className="font-serif text-sm font-medium text-espresso">
                    {p.title}
                  </p>
                  <p className="text-[11px] text-cocoa/70">{p.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Editorial Footer Body */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 items-start">
          {/* Brand Story & Socials (4 cols) */}
          <div className="lg:col-span-4 pr-0 lg:pr-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-serif text-2xl tracking-[0.18em] text-espresso"
            >
              <span>FASHION ALLEY</span>
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 text-champagne fill-champagne -mt-3"
                aria-hidden="true"
              >
                <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
              </svg>
            </Link>

            <p className="mt-2 font-serif italic text-base text-espresso/85">
              Sparkle. Style. Repeat.
            </p>
            <p className="mt-3 text-xs sm:text-[13px] text-cocoa/75 leading-relaxed max-w-sm">
              Curated hair claws, satin scrunchies, pearl pins, kids accessories, and ready-to-gift combos crafted to elevate your everyday wardrobe.
            </p>

            {/* Social Pills */}
            <div className="mt-6 flex items-center gap-2.5">
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="w-9 h-9 rounded-full bg-ivory/90 border border-blush/60 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory hover:-translate-y-0.5 transition-all shadow-xs"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.pinterest.com/"
                target="_blank"
                rel="noreferrer"
                aria-label="Pinterest"
                className="w-9 h-9 rounded-full bg-ivory/90 border border-blush/60 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory hover:-translate-y-0.5 transition-all shadow-xs text-xs font-serif font-bold"
              >
                P
              </a>
              <a
                href="https://www.youtube.com/"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube"
                className="w-9 h-9 rounded-full bg-ivory/90 border border-blush/60 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory hover:-translate-y-0.5 transition-all shadow-xs"
              >
                <Youtube className="w-4 h-4" />
              </a>
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="w-9 h-9 rounded-full bg-ivory/90 border border-blush/60 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory hover:-translate-y-0.5 transition-all shadow-xs"
              >
                <Facebook className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Shop & Account (2 cols) */}
          <div className="lg:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-espresso mb-4">
              Shop &amp; Account
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-[13px] text-cocoa/80">
              {[
                { href: "/", label: "Home" },
                { href: "/search", label: "Search Catalog" },
                { href: "/cart", label: "Shopping Cart" },
                { href: "/orders", label: "My Orders" },
                { href: "/transactions", label: "My Transactions" },
                { href: "/account", label: "Profile & Address" },
                { href: "/admin", label: "Admin Backend" },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex items-center gap-1 hover:text-espresso hover:translate-x-0.5 transition-all"
                  >
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Information Pages from MySQL (3 cols) */}
          <div className="lg:col-span-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-espresso mb-4">
              Information
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-[13px] text-cocoa/80">
              {informationPages.map((info) => (
                <li key={info.informationId}>
                  <Link
                    href={`/info/${info.informationId}`}
                    className="inline-flex items-center gap-1 hover:text-espresso hover:translate-x-0.5 transition-all"
                  >
                    <span>{info.title}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1 hover:text-espresso hover:translate-x-0.5 transition-all"
                >
                  <span>Contact Us</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Luxury Trust & Payment Card (3 cols) */}
          <div className="lg:col-span-3">
            <div className="rounded-3xl bg-ivory/75 backdrop-blur-sm border border-white shadow-soft p-6 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-full bg-blush-soft border border-blush flex items-center justify-center text-espresso">
                <Gem className="w-5 h-5 stroke-[1.6]" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-cocoa/60 font-semibold">
                  Trusted Community
                </p>
                <p className="font-serif text-lg font-medium text-espresso mt-0.5">
                  6,800+ Registered Shoppers ♡
                </p>
              </div>

              <div className="pt-2 border-t border-blush/50 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-espresso/80">
                <span className="px-2.5 py-1 rounded-full bg-white border border-blush/60">
                  UPI
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-blush/60">
                  VISA
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-blush/60">
                  Mastercard
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white border border-blush/60">
                  Razorpay
                </span>
              </div>

              <Link
                href="/search"
                className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-espresso hover:underline pt-1"
              >
                <span>Explore New Arrivals</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-espresso/10 bg-white/25">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11.5px] text-cocoa/75">
          <span>© 2026 Fashion Alley. Crafted with ♡ for everyday sparkle.</span>
          <div className="flex items-center gap-4">
            <Link href="/info/3" className="hover:text-espresso transition-colors">
              Shipping Policy
            </Link>
            <span className="text-espresso/25">·</span>
            <Link href="/info/8" className="hover:text-espresso transition-colors">
              Privacy Policy
            </Link>
            <span className="text-espresso/25">·</span>
            <Link href="/info/5" className="hover:text-espresso transition-colors">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
