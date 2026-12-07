"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Package,
  Receipt,
  Home,
  LayoutGrid,
  ChevronRight,
  Instagram,
  Facebook,
  Youtube,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { handleOcImageError } from "@/lib/ocImage";
import type { DbCategory, DbInformationPage } from "@/lib/catalog";

function resolveInfoHref(
  pages: DbInformationPage[],
  keyword: string,
  fallbackId: number
): string {
  const match = pages.find((p) =>
    p.title.toLowerCase().includes(keyword.toLowerCase())
  );
  return `/info/${match ? match.informationId : fallbackId}`;
}

export function Navbar({
  categories,
  informationPages = [],
}: {
  categories: DbCategory[];
  informationPages?: DbInformationPage[];
}) {
  const pathname = usePathname();
  const { cartCount, wishlist, user, logout, setIsCartOpen, setIsSearchOpen } =
    useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedCatId, setExpandedCatId] = useState<number | null>(null);

  const policyLinks = [
    { href: resolveInfoHref(informationPages, "about", 4), label: "About Us" },
    { href: "/contact", label: "Contact Us" },
    {
      href: resolveInfoHref(informationPages, "terms", 5),
      label: "Terms & Conditions",
    },
    {
      href: resolveInfoHref(informationPages, "privacy", 8),
      label: "Privacy Policy",
    },
    {
      href: resolveInfoHref(informationPages, "return", 7),
      label: "Return Policy",
    },
    {
      href: resolveInfoHref(informationPages, "shipping", 3),
      label: "Shipping Policy",
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-ivory/95 backdrop-blur-md border-b border-blush/55 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-14 sm:h-16 lg:h-[74px] grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 lg:gap-8">
          {/* Left: Hamburger Menu + Desktop Navigation (Categories first) */}
          <div className="flex items-center gap-2 lg:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="w-9 h-9 shrink-0 flex items-center justify-center text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <Menu className="w-5 h-5 stroke-[1.8]" />
            </button>

            <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] font-medium text-cocoa whitespace-nowrap">
              {/* Live Categories Dropdown (First) */}
              <div
                className="relative"
                onMouseEnter={() => setMenuOpen(true)}
                onMouseLeave={() => setMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className={`flex items-center gap-1 py-2 transition-colors hover:text-espresso ${
                    pathname.startsWith("/category")
                      ? "text-espresso font-semibold"
                      : "text-cocoa/85"
                  }`}
                >
                  <span>Categories</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-full pt-2 w-[640px] z-50"
                    >
                      <div className="bg-ivory rounded-2xl shadow-luxe border border-blush/60 p-6 grid grid-cols-3 gap-5 whitespace-normal">
                        {categories.map((cat) => (
                          <div key={cat.categoryId} className="space-y-2">
                            <Link
                              href={`/category/${cat.categoryId}`}
                              onClick={() => setMenuOpen(false)}
                              className="flex items-center gap-2.5 text-sm font-semibold text-espresso hover:underline"
                            >
                              <img
                                src={cat.image}
                                alt={cat.name}
                                onError={handleOcImageError}
                                className="w-8 h-8 rounded-lg object-cover bg-blush-soft shrink-0"
                              />
                              <span>{cat.name}</span>
                            </Link>
                            {cat.subcategories && cat.subcategories.length > 0 && (
                              <ul className="pl-2 space-y-1 border-l border-blush/60">
                                {cat.subcategories.slice(0, 6).map((sub) => (
                                  <li key={sub.categoryId}>
                                    <Link
                                      href={`/category/${sub.categoryId}`}
                                      onClick={() => setMenuOpen(false)}
                                      className="block text-xs text-cocoa/75 hover:text-espresso py-0.5 truncate"
                                    >
                                      {sub.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                href="/"
                className={`py-2 transition-colors hover:text-espresso ${
                  pathname === "/" ? "text-espresso font-semibold" : "text-cocoa/85"
                }`}
              >
                Home
              </Link>

              <Link
                href="/orders"
                className={`py-2 transition-colors hover:text-espresso ${
                  pathname === "/orders" ? "text-espresso font-semibold" : "text-cocoa/85"
                }`}
              >
                My Orders
              </Link>

              {/* Policies & Info Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setInfoOpen(true)}
                onMouseLeave={() => setInfoOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setInfoOpen((v) => !v)}
                  className={`flex items-center gap-1 py-2 transition-colors hover:text-espresso ${
                    pathname.startsWith("/info") || pathname === "/contact"
                      ? "text-espresso font-semibold"
                      : "text-cocoa/85"
                  }`}
                >
                  <span>Info</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                </button>

                <AnimatePresence>
                  {infoOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-full pt-2 w-52 z-50"
                    >
                      <div className="bg-ivory rounded-2xl shadow-luxe border border-blush/60 p-2 text-xs whitespace-normal">
                        {policyLinks.map((item) => (
                          <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => setInfoOpen(false)}
                            className="block px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso font-medium transition-colors"
                          >
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>
          </div>

          {/* Center: FASHION ALLEY Wordmark */}
          <Link href="/" className="flex flex-col items-center justify-center shrink-0 group px-1 sm:px-2">
            <span className="relative font-serif text-[15px] sm:text-xl lg:text-2xl tracking-[0.12em] sm:tracking-[0.16em] font-medium text-espresso leading-none whitespace-nowrap">
              FASHION ALLEY
              <svg
                viewBox="0 0 24 24"
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-champagne fill-champagne absolute -top-2 sm:-top-2.5 left-[48%] -translate-x-1/2 group-hover:scale-125 transition-transform"
                aria-hidden="true"
              >
                <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4Z" />
              </svg>
            </span>
          </Link>

          {/* Right: Search, Account (Desktop), Wishlist (Desktop), Shopping Bag */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search products"
              className="w-9 h-9 flex items-center justify-center text-espresso/85 hover:text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <Search className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] stroke-[1.7]" />
            </button>

            {/* Account Menu (Desktop & Tablet) */}
            <div
              className="relative hidden sm:block"
              onMouseEnter={() => setAccountOpen(true)}
              onMouseLeave={() => setAccountOpen(false)}
            >
              <Link
                href={user ? "/orders" : "/login"}
                aria-label="Account"
                className="inline-flex items-center gap-1.5 p-2 text-espresso/85 hover:text-espresso hover:bg-blush-soft rounded-full transition-colors"
              >
                <User className="w-[19px] h-[19px] stroke-[1.7]" />
                {user && (
                  <span className="hidden xl:inline text-xs font-medium max-w-[80px] truncate">
                    {user.firstname}
                  </span>
                )}
              </Link>

              <AnimatePresence>
                {accountOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full pt-2 w-52 z-50"
                  >
                    <div className="bg-ivory rounded-2xl shadow-luxe border border-blush/60 p-2 text-xs">
                      {user ? (
                        <>
                          <div className="px-3 py-2 border-b border-blush/50 mb-1">
                            <p className="font-semibold text-espresso truncate">
                              {user.firstname} {user.lastname}
                            </p>
                            <p className="text-[11px] text-cocoa/60 truncate">{user.email}</p>
                          </div>
                          <Link
                            href="/account"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso"
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>Profile &amp; Address</span>
                          </Link>
                          <Link
                            href="/orders"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso"
                          >
                            <Package className="w-3.5 h-3.5" />
                            <span>My Orders</span>
                          </Link>
                          <Link
                            href="/transactions"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>My Transactions</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              logout();
                              setAccountOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso text-left"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Log Out</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <Link
                            href="/login"
                            onClick={() => setAccountOpen(false)}
                            className="block px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso font-medium"
                          >
                            Login
                          </Link>
                          <Link
                            href="/register"
                            onClick={() => setAccountOpen(false)}
                            className="block px-3 py-2 rounded-xl hover:bg-blush-soft text-espresso font-medium"
                          >
                            Create Account
                          </Link>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="hidden sm:inline-flex relative w-9 h-9 items-center justify-center text-espresso/85 hover:text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <Heart className="w-[19px] h-[19px] stroke-[1.7]" />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-blush text-espresso text-[10px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open shopping bag"
              className="relative w-9 h-9 flex items-center justify-center text-espresso/85 hover:text-espresso hover:bg-blush-soft rounded-full transition-colors"
            >
              <ShoppingBag className="w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] stroke-[1.7]" />
              <motion.span
                key={cartCount}
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                className="absolute top-0.5 right-0 min-w-[16px] h-[16px] px-1 rounded-full bg-espresso text-ivory text-[9.5px] font-bold flex items-center justify-center"
              >
                {cartCount}
              </motion.span>
            </button>
          </div>
        </div>
      </header>

      {/* Left Slide-Over Drawer (kept outside sticky/blur header so fixed spans full viewport) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-espresso/35 backdrop-blur-xs z-[60]"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed inset-y-0 left-0 w-[84%] max-w-xs bg-ivory z-[60] shadow-luxe p-6 pb-24 lg:pb-8 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-blush">
                  <span className="font-serif text-base tracking-[0.14em] uppercase text-espresso">
                    Categories &amp; Menu
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-full hover:bg-blush-soft text-espresso"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* 1. Category Menu First */}
                <div className="mt-5">
                  <p className="text-[11px] uppercase tracking-widest text-cocoa/55 font-semibold mb-3">
                    Categories
                  </p>
                  <div className="space-y-2">
                    {categories.map((cat) => {
                      const hasSubs = Boolean(
                        cat.subcategories && cat.subcategories.length > 0
                      );
                      const isExpanded = expandedCatId === cat.categoryId;
                      return (
                        <div key={cat.categoryId} className="rounded-xl bg-blush-soft/60 overflow-hidden">
                          <div className="flex items-center justify-between">
                            <Link
                              href={`/category/${cat.categoryId}`}
                              onClick={() => setMobileMenuOpen(false)}
                              className="flex-1 flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-espresso hover:bg-blush/50 transition-colors min-w-0"
                            >
                              <img
                                src={cat.image}
                                alt={cat.name}
                                onError={handleOcImageError}
                                className="w-6 h-6 rounded-md object-cover bg-white shrink-0"
                              />
                              <span className="truncate">
                                {cat.name}{" "}
                                <span className="font-normal text-cocoa/60">
                                  ({cat.productCount})
                                </span>
                              </span>
                            </Link>
                            {hasSubs && (
                              <button
                                type="button"
                                aria-label={`Toggle ${cat.name} subcategories`}
                                onClick={() =>
                                  setExpandedCatId((prev) =>
                                    prev === cat.categoryId ? null : cat.categoryId
                                  )
                                }
                                className="p-2.5 text-espresso/75 hover:text-espresso hover:bg-blush/50 transition-colors"
                              >
                                <ChevronRight
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    isExpanded ? "rotate-90" : ""
                                  }`}
                                />
                              </button>
                            )}
                          </div>

                          {hasSubs && isExpanded && (
                            <div className="px-3 pb-2.5 pt-1 space-y-1 border-t border-blush/50 bg-white/55">
                              {cat.subcategories!.map((sub) => (
                                <Link
                                  key={sub.categoryId}
                                  href={`/category/${sub.categoryId}`}
                                  onClick={() => setMobileMenuOpen(false)}
                                  className="block py-1.5 px-2 rounded-lg text-[11.5px] text-cocoa hover:text-espresso hover:bg-blush-soft/70 transition-colors truncate"
                                >
                                  {sub.name}{" "}
                                  <span className="text-cocoa/50">
                                    ({sub.productCount})
                                  </span>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Other Menu */}
                <div className="mt-6 pt-5 border-t border-blush/60">
                  <p className="text-[11px] uppercase tracking-widest text-cocoa/55 font-semibold mb-2.5">
                    Menu
                  </p>
                  <div className="space-y-1">
                    {[
                      { href: "/", label: "Home" },
                      { href: "/search", label: "Search Catalog" },
                      { href: "/cart", label: "Shopping Cart" },
                      { href: "/checkout", label: "Express Checkout" },
                      { href: "/orders", label: "My Orders" },
                      { href: "/transactions", label: "My Transactions" },
                      { href: "/account", label: "Profile & Address" },
                      {
                        href: user ? "/orders" : "/login",
                        label: user ? `Hi, ${user.firstname}` : "Login / Register",
                      },
                    ].map((item) => (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block py-2 px-3 rounded-xl text-sm font-medium text-cocoa hover:bg-blush-soft/70"
                      >
                        {item.label}
                      </Link>
                    ))}
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 py-2 px-3 rounded-xl text-sm font-semibold text-espresso hover:bg-blush-soft/70 text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log Out</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Information & Policies */}
                <div className="mt-6 pt-5 border-t border-blush/60">
                  <p className="text-[11px] uppercase tracking-widest text-cocoa/55 font-semibold mb-2.5">
                    Information &amp; Policies
                  </p>
                  <div className="space-y-1">
                    {policyLinks.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block py-2 px-3 rounded-xl text-sm font-medium text-cocoa hover:bg-blush-soft/70"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* 4. Social Links */}
                <div className="mt-6 pt-5 border-t border-blush/60">
                  <p className="text-[11px] uppercase tracking-widest text-cocoa/55 font-semibold mb-3">
                    Follow Us
                  </p>
                  <div className="flex items-center gap-2.5">
                    <a
                      href="https://www.instagram.com/fashion_alley14/"
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Instagram"
                      className="w-9 h-9 rounded-full bg-white border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
                    >
                      <Instagram className="w-4 h-4" />
                    </a>
                    <a
                      href="https://www.facebook.com/FashionAlleyAccessories"
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Facebook"
                      className="w-9 h-9 rounded-full bg-white border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
                    >
                      <Facebook className="w-4 h-4" />
                    </a>
                    <a
                      href="https://fashionalley.co.in/#"
                      target="_blank"
                      rel="noreferrer"
                      aria-label="YouTube"
                      className="w-9 h-9 rounded-full bg-white border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
                    >
                      <Youtube className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Mobile-Only App Bottom Navigation Bar (hidden on desktop lg+) */}
      <nav
        aria-label="Mobile app navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-ivory/95 backdrop-blur-md border-t border-blush/70 shadow-[0_-6px_24px_rgba(72,43,37,0.08)]"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              pathname === "/" ? "text-espresso font-bold" : "text-cocoa/65"
            }`}
          >
            <Home className="w-[19px] h-[19px] stroke-[1.8]" />
            <span>Home</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              pathname.startsWith("/category")
                ? "text-espresso font-bold"
                : "text-cocoa/65"
            }`}
          >
            <LayoutGrid className="w-[19px] h-[19px] stroke-[1.8]" />
            <span>Categories</span>
          </button>

          <Link
            href="/search"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              pathname === "/search" ? "text-espresso font-bold" : "text-cocoa/65"
            }`}
          >
            <Search className="w-[19px] h-[19px] stroke-[1.8]" />
            <span>Explore</span>
          </Link>

          <Link
            href="/wishlist"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              pathname === "/wishlist" ? "text-espresso font-bold" : "text-cocoa/65"
            }`}
          >
            <div className="relative">
              <Heart className="w-[19px] h-[19px] stroke-[1.8]" />
              {wishlist.length > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-blush text-espresso text-[9px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </div>
            <span>Wishlist</span>
          </Link>

          <Link
            href={user ? "/account" : "/login"}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              pathname === "/account" || pathname === "/orders" || pathname === "/login"
                ? "text-espresso font-bold"
                : "text-cocoa/65"
            }`}
          >
            <User className="w-[19px] h-[19px] stroke-[1.8]" />
            <span>{user ? "Account" : "Login"}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
