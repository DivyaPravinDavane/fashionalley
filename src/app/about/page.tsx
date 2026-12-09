import Link from "next/link";
import {
  Sparkles,
  Award,
  Globe,
  ShieldCheck,
  ArrowRight,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";

const PILLARS = [
  {
    icon: Sparkles,
    title: "Curated Imported Range",
    text: "A wide selection of Korean-inspired hair claws, satin scrunchies, pearl hairpins, kids clips, and gift combos at wholesale-friendly prices.",
  },
  {
    icon: Award,
    title: "10,000+ Happy Buyers",
    text: "Trusted by over 10,000 retailers, resellers, and everyday shoppers across India and abroad for consistent quality and trend-forward collections.",
  },
  {
    icon: ShieldCheck,
    title: "Quality First Standards",
    text: "Every design is selected for durable grip, neat finishing, and comfortable daily wear so your customers keep coming back.",
  },
  {
    icon: Globe,
    title: "Pan-India & Global Reach",
    text: "Dispatched within 1–3 business days from our New Delhi studio with reliable tracking across India and international destinations.",
  },
];

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-16 space-y-12">
      {/* Picture-Free Editorial Header Card */}
      <section className="rounded-3xl bg-gradient-to-br from-ivory via-blush-soft/60 to-ivory border border-blush/65 shadow-soft px-6 sm:px-12 py-12 lg:py-16">
        <div className="max-w-3xl space-y-5">
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.24em] text-espresso/65">
            OUR STORY · FASHION ALLEY
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl text-espresso leading-tight tracking-tight">
            India&apos;s trusted online store for imported hair accessories.
          </h1>
          <div className="space-y-3.5 text-sm sm:text-[15px] text-cocoa/85 leading-relaxed">
            <p>
              <strong>Fashion Alley</strong> is an online wholesale and retail hair accessories store offering a wide range of imported hair accessories in India at amazing prices.
            </p>
            <p>
              We are committed to creating a smooth, dependable platform where retailers, wholesalers, and shoppers can discover fresh styles effortlessly. Backed by <strong>10,000+ happy customers</strong> across Pan-India and overseas, we maintain strict quality standards across every single piece we ship.
            </p>
          </div>

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-cocoa transition-colors shadow-soft"
            >
              <span>Explore Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-blush text-espresso text-xs font-semibold uppercase tracking-wider hover:bg-blush-soft transition-colors"
            >
              <span>Contact Us</span>
            </Link>
          </div>
        </div>

        {/* Key Numbers Strip */}
        <div className="mt-10 pt-8 border-t border-blush/60 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { value: "10,000+", label: "Retailers & Wholesalers Served" },
            { value: "2,400+", label: "Curated Hair Accessory Styles" },
            { value: "Pan-India & Global", label: "Tracked Fast Dispatch" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-white/85 border border-blush/55 px-5 py-4"
            >
              <p className="font-serif text-2xl font-medium text-espresso">{stat.value}</p>
              <p className="text-xs text-cocoa/70 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Four Structured Pillars */}
      <section className="space-y-7">
        <div className="text-center max-w-xl mx-auto">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-cocoa/60">
            OUR PROMISE
          </span>
          <h2 className="mt-1.5 font-serif italic text-3xl text-espresso">
            Why Shop With Fashion Alley
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-6 rounded-3xl bg-white/90 border border-blush/55 shadow-card space-y-3"
              >
                <div className="w-10 h-10 rounded-2xl bg-blush-soft flex items-center justify-center text-espresso">
                  <Icon className="w-5 h-5 stroke-[1.7]" />
                </div>
                <h3 className="font-serif text-xl text-espresso">{item.title}</h3>
                <p className="text-xs sm:text-sm text-cocoa/80 leading-relaxed">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Registered Studio Details Strip */}
      <section className="rounded-3xl bg-white/90 border border-blush/60 shadow-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-cocoa/60">
              Registered Office
            </p>
            <p className="text-xs sm:text-sm text-espresso mt-1 leading-relaxed">
              5094, Anaj Mandi Rd, Rui Mandi, Sadar Bazaar, New Delhi, Delhi 110006
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
            <Phone className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-cocoa/60">
              Phone &amp; WhatsApp
            </p>
            <a
              href="tel:+918368802836"
              className="block text-sm font-medium text-espresso mt-1 hover:underline"
            >
              +91 83688 02836
            </a>
            <p className="text-[11.5px] text-cocoa/65 mt-0.5">10:00 AM – 7:30 PM IST</p>
          </div>
        </div>
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-cocoa/60">
              Email Support
            </p>
            <a
              href="mailto:info@fashionalley.co.in"
              className="block text-sm font-medium text-espresso mt-1 hover:underline"
            >
              info@fashionalley.co.in
            </a>
            <a
              href="mailto:support@fashionalley.co.in"
              className="block text-xs text-cocoa/75 mt-0.5 hover:underline"
            >
              support@fashionalley.co.in
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
