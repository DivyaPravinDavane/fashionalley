"use client";

import React, { useState } from "react";
import { Mail, Phone, MapPin, Clock, CheckCircle2, ChevronDown } from "lucide-react";

const FAQS = [
  {
    id: "shipping",
    q: "What is Fashion Alley's Shipping Policy & delivery timeline?",
    a: "We strive to deliver every piece in excellent condition and the fastest time possible. Estimated delivery is 5–6 days from purchase depending on your location. Orders above ₹599 qualify for Free Shipping. Please provide complete House/Floor/Street details, a Landmark, and accurate Postal Code for smooth delivery.",
  },
  {
    id: "anti-tarnish",
    q: "How does Fashion Alley's Special Anti-Tarnish Coating work?",
    a: "Our Anti-Tarnish line features a special protective coating and 316L/alloy finishes that resist daily tarnishing, sweat, and moisture—and all Fashion Alley pieces are nickel-free and lead-free for sensitive skin.",
  },
  {
    id: "returns",
    q: "What is Fashion Alley's Returns & Exchanges policy?",
    a: "We offer a 7-day exchange or store-credit return for damaged or incorrect deliveries. Share your Order ID and an unboxing video with support@fashionalley.com or WhatsApp +91-9350840880 and our team will resolve it promptly.",
  },
  {
    id: "faq",
    q: "How do the Mystery Gift and Free Jewellery Organiser offers work?",
    a: "Orders above ₹599 unlock Free Shipping, ₹699+ include a complimentary Mystery Jewellery Gift, and ₹999+ unlock a Free Travel Jewellery Organiser automatically in your bag.",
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14 space-y-14">
      <div className="text-center max-w-xl mx-auto">
        <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
          WE&apos;RE HERE TO HELP
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl text-espresso">
          Contact &amp; Customer Care
        </h1>
        <p className="mt-2 text-sm text-cocoa/75">
          Questions about orders, gifting bundles, or anti-tarnish care? Reach our Gurugram studio team anytime during support hours.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl bg-blush-soft/75 border border-blush space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-espresso shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cocoa/60">
                  Customer Support Email
                </p>
                <p className="text-sm font-medium text-espresso mt-0.5">
                  support@fashionalley.com
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-espresso shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cocoa/60">
                  WhatsApp &amp; Phone Support
                </p>
                <p className="text-sm font-medium text-espresso mt-0.5">
                  +91-9350840880
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-espresso shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cocoa/60">
                  Support Hours
                </p>
                <p className="text-sm text-espresso mt-0.5">
                  Monday – Saturday · 10:30 AM – 5:30 PM IST
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-espresso shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cocoa/60">
                  Registered Studio &amp; HQ
                </p>
                <p className="text-xs sm:text-sm text-cocoa/85 mt-0.5 leading-relaxed">
                  Fashion Alley Studio, Plot No. 487, Udyog Vihar Phase V, Sector 19, Gurugram, Haryana 122016
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-7 sm:p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card">
          {submitted ? (
            <div className="py-12 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-espresso mx-auto" />
              <h2 className="font-serif text-2xl text-espresso">
                Message Received!
              </h2>
              <p className="text-sm text-cocoa/75 max-w-md mx-auto">
                Thank you for reaching out to Fashion Alley. Our care specialist will reply shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-serif text-2xl text-espresso mb-2">
                Send Us a Note
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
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
                placeholder="How can we make your Fashion Alley experience sparkle?"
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

      {/* FAQ Accordion */}
      <section id="faq" className="max-w-3xl mx-auto pt-4">
        <h2 className="font-serif italic text-3xl text-espresso text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item) => {
            const isOpen = openFaq === item.id;
            return (
              <div
                key={item.id}
                id={item.id}
                className="rounded-2xl bg-white/85 border border-blush/60 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? "" : item.id)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left text-sm font-semibold text-espresso"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-4 text-xs sm:text-sm text-cocoa/80 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
