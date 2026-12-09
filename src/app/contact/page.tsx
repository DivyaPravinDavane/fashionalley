"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

const POLICY_LINKS = [
  { href: "/info/4", label: "About Us" },
  { href: "/contact", label: "Contact Us", active: true },
  { href: "/info/5", label: "Terms & Conditions" },
  { href: "/info/8", label: "Privacy Policy" },
  { href: "/info/7", label: "Return Policy" },
  { href: "/info/3", label: "Shipping Policy" },
];

const FAQS = [
  {
    id: "shipping",
    q: "What is Fashion Alley's Shipping & Dispatch timeline?",
    a: "Orders are dispatched within 1–3 business days after placement. Standard delivery takes 3–8 working days after dispatch (10–15 working days for remote or low-coverage areas). Tracking details are shared as soon as your shipment is dispatched, and we also ship outside India.",
  },
  {
    id: "returns",
    q: "How do returns, replacements, or missing item claims work?",
    a: "Orders cannot be cancelled once placed. If you receive a damaged, defective, incorrect, or missing item, share a complete unedited unboxing video within 24–48 hours of delivery to support@fashionalley.co.in or +91 83688 02836. Approved refunds take 5–7 days for COD (bank transfer), 5–9 days for prepaid orders, or 1 day via Gift Card.",
  },
  {
    id: "wholesale",
    q: "Do you supply wholesale & bulk orders with GST billing?",
    a: "Yes! Fashion Alley caters to 10,000+ retailers and wholesalers across India and overseas. You can enter your Company Name and GST Number directly during Express Checkout for business invoicing.",
  },
  {
    id: "tracking",
    q: "How can I track my order and payment status?",
    a: "Sign in to your Fashion Alley account and visit My Orders to view your live order status, payment reference, and item details anytime.",
  },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<string>("shipping");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-cocoa/65 mb-7">
        <Link href="/" className="hover:text-espresso transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-espresso font-medium">Contact Us</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation Rail (Matches /info/[id] Pages) */}
        <aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-3xl bg-white/90 border border-blush/60 shadow-card p-4 space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-cocoa/55 px-3 pt-1 pb-2.5 border-b border-blush/50 mb-1.5">
              Information &amp; Policies
            </p>
            {POLICY_LINKS.map((item) => (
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
        </aside>

        {/* Main Structured Contact Area (Zero Pictures) */}
        <div className="lg:col-span-9 space-y-8">
          {/* Header + 4 Structured Contact Cards */}
          <div className="rounded-3xl bg-white/95 border border-blush/60 shadow-soft overflow-hidden">
            <div className="px-6 sm:px-10 py-8 sm:py-10 bg-gradient-to-br from-ivory via-blush-soft/45 to-ivory border-b border-blush/55">
              <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.24em] text-espresso/65">
                CUSTOMER CARE · FASHION ALLEY
              </span>
              <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-espresso tracking-tight">
                Contact Us
              </h1>
              <p className="mt-2 text-sm text-cocoa/80 max-w-2xl leading-relaxed">
                Have questions about orders, wholesale inquiries, shipping, or returns? Reach our New Delhi team directly during support hours.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <a
                  href="mailto:info@fashionalley.co.in"
                  className="p-4 rounded-2xl bg-white/90 border border-blush/60 flex items-start gap-3.5 hover:border-espresso/40 transition-colors shadow-xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-cocoa/55">
                      Email Support
                    </p>
                    <p className="text-sm font-semibold text-espresso mt-0.5 truncate">
                      info@fashionalley.co.in
                    </p>
                    <p className="text-[11.5px] text-cocoa/70 truncate">
                      support@fashionalley.co.in
                    </p>
                  </div>
                </a>

                <a
                  href="tel:+918368802836"
                  className="p-4 rounded-2xl bg-white/90 border border-blush/60 flex items-start gap-3.5 hover:border-espresso/40 transition-colors shadow-xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-cocoa/55">
                      Phone &amp; WhatsApp
                    </p>
                    <p className="text-sm font-semibold text-espresso mt-0.5">
                      +91 83688 02836
                    </p>
                    <p className="text-[11.5px] text-cocoa/70">
                      Order help &amp; wholesale desk
                    </p>
                  </div>
                </a>

                <div className="p-4 rounded-2xl bg-white/90 border border-blush/60 flex items-start gap-3.5 shadow-xs">
                  <div className="w-9 h-9 rounded-xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-cocoa/55">
                      Business Hours
                    </p>
                    <p className="text-sm font-semibold text-espresso mt-0.5">
                      10:00 AM – 7:30 PM IST
                    </p>
                    <p className="text-[11.5px] text-cocoa/70">Monday – Saturday</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/90 border border-blush/60 flex items-start gap-3.5 shadow-xs">
                  <div className="w-9 h-9 rounded-xl bg-blush-soft flex items-center justify-center text-espresso shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-cocoa/55">
                      Registered Address
                    </p>
                    <p className="text-xs font-medium text-espresso mt-0.5 leading-relaxed">
                      5094, Anaj Mandi Rd, Rui Mandi, Sadar Bazaar, New Delhi, Delhi 110006
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Contact Message Form */}
            <div className="px-6 sm:px-10 py-8">
              {submitted ? (
                <div className="py-10 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h2 className="font-serif text-2xl text-espresso">
                    Message Received
                  </h2>
                  <p className="text-sm text-cocoa/75 max-w-md mx-auto">
                    Thank you for reaching out to Fashion Alley. Our support team will get back to you shortly.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <h2 className="font-serif text-2xl text-espresso">
                      Send Us a Message
                    </h2>
                    <p className="text-xs text-cocoa/70 mt-0.5">
                      Share your order number or inquiry details for faster assistance.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Your Name *"
                      className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Address *"
                      className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Order ID (optional, e.g. FA-2026-1042)"
                    className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                  />
                  <textarea
                    rows={4}
                    required
                    placeholder="How can we help you today?"
                    className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                  />
                  <button
                    type="submit"
                    className="px-8 py-3.5 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-cocoa transition-colors shadow-soft"
                  >
                    Send Message
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Structured FAQ Accordion */}
          <section id="faq" className="rounded-3xl bg-white/95 border border-blush/60 shadow-card p-6 sm:p-8 space-y-5">
            <div>
              <span className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-cocoa/55">
                QUICK ANSWERS
              </span>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl text-espresso">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-2.5">
              {FAQS.map((item) => {
                const isOpen = openFaq === item.id;
                return (
                  <div
                    key={item.id}
                    id={item.id}
                    className="rounded-2xl bg-ivory/80 border border-blush/55 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? "" : item.id)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold text-espresso"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-espresso/75 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-cocoa/80 leading-relaxed border-t border-blush/40 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
