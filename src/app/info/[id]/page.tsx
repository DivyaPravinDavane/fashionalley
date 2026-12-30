import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ChevronRight,
  Truck,
  ShieldCheck,
  RotateCcw,
  FileText,
  Sparkles,
  Mail,
  Phone,
  MapPin,
  CheckCircle2,
  Clock,
  Globe,
  Award,
  Building2,
} from "lucide-react";
import {
  getInformationPage,
  getAllInformationPages,
  getShippingConfig,
} from "@/lib/catalog";
import { parseOpenCartInfoHtml } from "@/lib/infoFormatter";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageTheme = "about" | "shipping" | "return" | "terms" | "privacy" | "default";

function detectTheme(title: string, id: number): PageTheme {
  const t = title.toLowerCase();
  if (t.includes("about") || id === 4) return "about";
  if (t.includes("shipping") || t.includes("delivery") || id === 3 || id === 6)
    return "shipping";
  if (t.includes("return") || t.includes("refund") || id === 7) return "return";
  if (t.includes("term") || id === 5) return "terms";
  if (t.includes("privacy") || id === 8) return "privacy";
  return "default";
}

function getPageMeta(theme: PageTheme, rawTitle: string) {
  switch (theme) {
    case "about":
      return {
        eyebrow: "WHO WE ARE · FASHION ALLEY",
        displayTitle: "About Us",
        subtitle:
          "India's trusted online wholesale & retail destination for curated imported hair accessories.",
        highlights: [
          { icon: Award, label: "10,000+ Customers", sub: "Trusted retailers & wholesalers" },
          { icon: Sparkles, label: "Imported Range", sub: "Curated hair accessories" },
          { icon: Globe, label: "Pan-India & Global", sub: "Nationwide & overseas shipping" },
        ],
      };
    case "shipping":
      return {
        eyebrow: "DISPATCH & DELIVERY",
        displayTitle: rawTitle.trim() || "Shipping Policy",
        subtitle:
          "Clear dispatch timelines, delivery estimates, and live shipment tracking across India and abroad.",
        highlights: [
          { icon: Clock, label: "1–3 Business Days", sub: "Order dispatch window" },
          { icon: Truck, label: "3–8 Working Days", sub: "Standard delivery after dispatch" },
          { icon: Globe, label: "India & Overseas", sub: "Tracking shared on dispatch" },
        ],
      };
    case "return":
      return {
        eyebrow: "RETURNS, REFUNDS & MISSING ITEMS",
        displayTitle: "Return & Refund Policy",
        subtitle:
          "Transparent guidelines for damaged, defective, incorrect, or missing item claims and refund timelines.",
        highlights: [
          { icon: Clock, label: "24–48 Hours", sub: "Unboxing video claim window" },
          { icon: RotateCcw, label: "Replacement / Refund", sub: "For defective or wrong items" },
          { icon: ShieldCheck, label: "1–9 Days", sub: "Authorized refund processing" },
        ],
      };
    case "terms":
      return {
        eyebrow: "TERMS OF SERVICE",
        displayTitle: "Terms & Conditions",
        subtitle:
          "Please review the terms governing access to and purchases made through Fashion Alley.",
        highlights: [
          { icon: FileText, label: "Site Usage", sub: "Applies to all browsers & buyers" },
          { icon: ShieldCheck, label: "Product Availability", sub: "Updated dynamically with stock" },
          { icon: Building2, label: "Fashion Alley", sub: "Sadar Bazaar, New Delhi" },
        ],
      };
    case "privacy":
      return {
        eyebrow: "DATA & PRIVACY PROTECTION",
        displayTitle: "Privacy Policy",
        subtitle:
          "How Fashion Alley collects, uses, and safeguards your account and order information.",
        highlights: [
          { icon: ShieldCheck, label: "Protected Data", sub: "Secure account & order handling" },
          { icon: FileText, label: "Transparent Practices", sub: "Clear collection & usage terms" },
          { icon: MapPin, label: "Registered Office", sub: "Sadar Bazaar, New Delhi 110006" },
        ],
      };
    default:
      return {
        eyebrow: "FASHION ALLEY INFORMATION",
        displayTitle: rawTitle.trim() || "Information",
        subtitle: "Official store guidelines and customer information from Fashion Alley.",
        highlights: [],
      };
  }
}

function getSidebarLabel(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("return") || t.includes("refund")) return "Return Policy";
  if (t.includes("term")) return "Terms & Conditions";
  if (t.includes("privacy")) return "Privacy Policy";
  if (t.includes("shipping")) return "Shipping Policy";
  if (t.includes("about")) return "About Us";
  return title.trim();
}

function getSidebarOrder(title: string): number {
  const t = title.toLowerCase();
  if (t.includes("about")) return 1;
  if (t.includes("term")) return 3;
  if (t.includes("privacy")) return 4;
  if (t.includes("return") || t.includes("refund")) return 5;
  if (t.includes("shipping")) return 6;
  return 10;
}

export default async function InformationPage({
  params,
}: {
  params: { id: string };
}) {
  const id = Number(params.id);
  if (!Number.isFinite(id) || id <= 0) {
    notFound();
  }

  // Information ID 6 ("Delivery Information") is empty in OpenCart; redirect to Shipping Policy
  if (id === 6) {
    redirect("/info/3");
  }

  const [info, allInfos, shippingCfg] = await Promise.all([
    getInformationPage(id),
    getAllInformationPages(),
    getShippingConfig(),
  ]);

  if (!info) {
    notFound();
  }

  const theme = detectTheme(info.title, info.informationId);
  const meta = getPageMeta(theme, info.title);
  const structured = parseOpenCartInfoHtml(info.description, info.title);

  // Build ordered sidebar nav with Contact Us right after About Us
  const filteredInfos = allInfos
    .filter((p) => !p.title.toLowerCase().includes("delivery information"))
    .sort((a, b) => getSidebarOrder(a.title) - getSidebarOrder(b.title));

  const sidebarItems: { href: string; label: string; active: boolean }[] = [];
  let contactInserted = false;
  for (const page of filteredInfos) {
    sidebarItems.push({
      href: `/info/${page.informationId}`,
      label: getSidebarLabel(page.title),
      active: page.informationId === info.informationId,
    });
    if (!contactInserted && page.title.toLowerCase().includes("about")) {
      sidebarItems.push({ href: "/contact", label: "Contact Us", active: false });
      contactInserted = true;
    }
  }
  if (!contactInserted) {
    sidebarItems.push({ href: "/contact", label: "Contact Us", active: false });
  }

  const supportEmail = structured.supportEmails[0] || "support@fashionalley.co.in";
  const supportPhone = structured.supportPhones[0] || "+91 83688 02836";

  const privacySectionTitles = [
    "1. Website Ownership & Acceptance",
    "2. Product Availability & Policy Updates",
    "3. Scope of Terms & Service Agreement",
    "4. User Eligibility & Agreement",
    "5. Policy Revisions & Privacy Commitment",
    "6. Information We Collect & How It Is Used",
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-cocoa/65 mb-7">
        <Link href="/" className="hover:text-espresso transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-espresso font-medium">{meta.displayTitle}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation Rail */}
        <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-3xl bg-white/90 border border-blush/60 shadow-card p-4 space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-cocoa/55 px-3 pt-1 pb-2.5 border-b border-blush/50 mb-1.5">
              Information &amp; Policies
            </p>
            {sidebarItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  item.active
                    ? "bg-espresso text-ivory shadow-xs"
                    : "text-espresso/85 hover:bg-blush-soft/75 hover:text-espresso"
                }`}
              >
                <span>{item.label}</span>
                <ChevronRight
                  className={`w-3.5 h-3.5 ${
                    item.active ? "text-ivory/80" : "text-cocoa/35"
                  }`}
                />
              </Link>
            ))}
          </div>

          <div className="rounded-3xl bg-blush-soft/65 border border-blush/70 p-5 space-y-3">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-espresso/75">
              Need Assistance?
            </p>
            <div className="space-y-2 text-xs text-cocoa/85">
              <a
                href={`mailto:${supportEmail}`}
                className="flex items-center gap-2.5 hover:text-espresso transition-colors break-all"
              >
                <Mail className="w-3.5 h-3.5 text-espresso shrink-0" />
                <span>{supportEmail}</span>
              </a>
              <a
                href={`tel:${supportPhone.replace(/\s+/g, "")}`}
                className="flex items-center gap-2.5 hover:text-espresso transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-espresso shrink-0" />
                <span>{supportPhone}</span>
              </a>
              <div className="flex items-start gap-2.5 pt-1 text-[11.5px] text-cocoa/75">
                <MapPin className="w-3.5 h-3.5 text-espresso shrink-0 mt-0.5" />
                <span>5094, Anaj Mandi Rd, Rui Mandi, Sadar Bazaar, New Delhi 110006</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Structured Content Column (Strictly Picture-Free) */}
        <article className="lg:col-span-9 rounded-3xl bg-white/95 border border-blush/60 shadow-soft overflow-hidden">
          {/* Editorial Header Band */}
          <div className="px-6 sm:px-10 py-8 sm:py-10 bg-gradient-to-br from-ivory via-blush-soft/45 to-ivory border-b border-blush/55">
            <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.24em] text-espresso/65">
              {meta.eyebrow}
            </span>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-espresso tracking-tight">
              {meta.displayTitle}
            </h1>
            <p className="mt-2.5 text-sm text-cocoa/80 max-w-2xl leading-relaxed">
              {meta.subtitle}
            </p>

            {/* Quick-Glance Key Highlights Strip */}
            {meta.highlights.length > 0 && (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {meta.highlights.map((h) => {
                  const Icon = h.icon;
                  return (
                    <div
                      key={h.label}
                      className="rounded-2xl bg-white/90 border border-blush/60 px-4 py-3.5 flex items-center gap-3 shadow-xs"
                    >
                      <div className="w-9 h-9 rounded-xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
                        <Icon className="w-4 h-4 stroke-[1.7]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-espresso truncate">
                          {h.label}
                        </p>
                        <p className="text-[11px] text-cocoa/65 truncate">{h.sub}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Structured Policy Body */}
          <div className="px-6 sm:px-10 py-8 sm:py-10 space-y-8">
            {/* Shipping Rates & Minimum Order Summary */}
            {theme === "shipping" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-ivory/85 border border-blush/60 space-y-1">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-cocoa/60">
                    Minimum Order Value
                  </p>
                  <p className="font-serif text-lg font-medium text-espresso">
                    ₹{shippingCfg.minOrderTotal.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11.5px] text-cocoa/75">
                    Wholesale order minimum (+{shippingCfg.gstRate}% GST)
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-ivory/85 border border-blush/60 space-y-1">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-cocoa/60">
                    Standard Shipping
                  </p>
                  <p className="font-serif text-lg font-medium text-espresso">
                    Flat ₹{shippingCfg.flatCost.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11.5px] text-cocoa/75">
                    On orders below ₹{shippingCfg.freeTotal.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50/75 border border-emerald-200/80 space-y-1">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-emerald-800/75">
                    Free Shipping
                  </p>
                  <p className="font-serif text-lg font-medium text-emerald-900">
                    ₹{shippingCfg.freeTotal.toLocaleString("en-IN")}+
                  </p>
                  <p className="text-[11.5px] text-emerald-800/80">
                    Complimentary pan-India dispatch
                  </p>
                </div>
              </div>
            )}

            {/* Paragraphs */}
            {structured.paragraphs.length > 0 && (
              <div className="space-y-4">
                {theme === "privacy" ? (
                  structured.paragraphs.map((para, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl bg-ivory/80 border border-blush/50 space-y-1.5"
                    >
                      <h2 className="font-serif text-base sm:text-lg font-medium text-espresso">
                        {privacySectionTitles[idx] || `${idx + 1}. Policy Clause`}
                      </h2>
                      <p className="text-sm text-cocoa/85 leading-relaxed">{para}</p>
                    </div>
                  ))
                ) : (
                  structured.paragraphs.map((para, idx) => (
                    <p
                      key={idx}
                      className={
                        idx === 0
                          ? "text-[15px] sm:text-base text-espresso/90 leading-relaxed font-medium"
                          : "text-sm sm:text-[15px] text-cocoa/85 leading-relaxed"
                      }
                    >
                      {para}
                    </p>
                  ))
                )}
              </div>
            )}

            {/* Structured Bullet / Clause Cards */}
            {structured.bullets.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-espresso/70">
                  {theme === "terms"
                    ? "Key Terms & Clauses"
                    : theme === "shipping"
                      ? "Shipping & Delivery Guidelines"
                      : theme === "return"
                        ? "Return, Cancellation & Claim Rules"
                        : "Policy Guidelines"}
                </h2>
                <div className="space-y-2.5">
                  {structured.bullets.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3.5 p-4 rounded-2xl bg-ivory/75 border border-blush/50"
                    >
                      {theme === "terms" ? (
                        <span className="w-7 h-7 rounded-full bg-blush-soft border border-blush text-espresso text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-espresso shrink-0 mt-1" />
                      )}
                      <p className="text-sm text-cocoa/85 leading-relaxed">{item}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Structured Data Tables (e.g. Return & Refund Timeline Table) */}
            {structured.tables.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-espresso/70">
                  Refund Processing Timelines
                </h2>
                {structured.tables.map((tbl, tIdx) => (
                  <div
                    key={tIdx}
                    className="overflow-x-auto rounded-2xl border border-blush/70 bg-white shadow-xs"
                  >
                    <table className="w-full text-left border-collapse">
                      {tbl.headers.length > 0 && (
                        <thead>
                          <tr className="bg-blush-soft/75 border-b border-blush/60">
                            {tbl.headers.map((head, hIdx) => (
                              <th
                                key={hIdx}
                                className="px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-espresso"
                              >
                                {head}
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody className="divide-y divide-blush/45">
                        {tbl.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="hover:bg-ivory/70 transition-colors"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-5 py-3.5 text-xs sm:text-sm ${
                                  cIdx === 0
                                    ? "font-semibold text-espresso"
                                    : "text-cocoa/85"
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            {/* About Us Structured Value Pillars (Typography + Icons Only, Zero Pictures) */}
            {theme === "about" && (
              <div className="pt-2 space-y-3">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-espresso/70">
                  Why Retailers &amp; Shoppers Choose Fashion Alley
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      title: "Wholesale & Retail Value",
                      body: "Competitive pricing across curated imported hair claws, clips, scrunchies, pins, and kids gift combos.",
                    },
                    {
                      title: "Consistent Quality Checks",
                      body: "Every batch is curated for durable finishes, clean presentation, and smooth everyday wear.",
                    },
                    {
                      title: "Pan-India & Global Dispatch",
                      body: "Reliable nationwide and international fulfillment straight from our New Delhi studio.",
                    },
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="p-5 rounded-2xl bg-ivory/80 border border-blush/55 space-y-1.5"
                    >
                      <h3 className="font-serif text-base font-medium text-espresso">
                        {card.title}
                      </h3>
                      <p className="text-xs text-cocoa/80 leading-relaxed">
                        {card.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Clean Support Footer Strip */}
            <div className="pt-6 border-t border-blush/55 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-espresso">
                  Questions regarding {meta.displayTitle}?
                </p>
                <p className="text-xs text-cocoa/70 mt-0.5">
                  Reach our team at{" "}
                  <a
                    href={`mailto:${supportEmail}`}
                    className="font-semibold text-espresso underline underline-offset-2"
                  >
                    {supportEmail}
                  </a>{" "}
                  or call{" "}
                  <a
                    href={`tel:${supportPhone.replace(/\s+/g, "")}`}
                    className="font-semibold text-espresso underline underline-offset-2"
                  >
                    {supportPhone}
                  </a>
                  .
                </p>
              </div>
              <Link
                href="/contact"
                className="self-start sm:self-auto px-5 py-2.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-wider transition-colors"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
