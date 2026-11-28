"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setSubscribed(true);
        setEmail("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-center">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.45 }}
        className="relative"
      >
        <div className="flex items-center justify-center gap-6">
          <svg
            viewBox="0 0 24 24"
            className="hidden sm:block w-5 h-5 text-blush-deep fill-blush-deep/60"
            aria-hidden="true"
          >
            <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
          </svg>
          <div>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-espresso">
              Stay in the sparkle.
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-cocoa/75">
              Get exclusive offers and style inspiration!
            </p>
          </div>
          <svg
            viewBox="0 0 24 24"
            className="hidden sm:block w-5 h-5 text-blush-deep fill-blush-deep/60"
            aria-hidden="true"
          >
            <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
          </svg>
        </div>

        {subscribed ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-6 inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-blush-soft border border-blush text-espresso text-sm font-medium"
          >
            <Check className="w-4 h-4 text-espresso" />
            <span>Subscribed! Your email has been saved to Fashion Alley.</span>
            <Sparkles className="w-4 h-4 text-champagne" />
          </motion.div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-6 max-w-md mx-auto flex items-center bg-white rounded-full p-1.5 border border-blush shadow-card focus-within:border-espresso/40 transition-colors"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 bg-transparent px-4 py-2 text-xs sm:text-sm text-espresso placeholder:text-cocoa/45 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold hover:bg-cocoa transition-colors shrink-0 disabled:opacity-60"
            >
              {loading ? "Saving..." : "Subscribe"}
            </button>
          </form>
        )}
      </motion.div>
    </section>
  );
}
