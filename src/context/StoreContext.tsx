"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import type { DbProduct, ShippingConfig } from "@/lib/catalog";

export interface CartItem {
  product: DbProduct;
  quantity: number;
}

export interface AppliedCoupon {
  code: string;
  discountAmount: number;
  freeShipping: boolean;
  message: string;
}

export interface AuthUser {
  customerId: number;
  email: string;
  firstname: string;
  lastname: string;
  telephone: string;
}

interface StoreContextValue {
  cart: CartItem[];
  wishlist: number[];
  lastViewed: DbProduct[];
  user: AuthUser | null;
  shippingConfig: ShippingConfig;
  appliedCoupon: AppliedCoupon | null;
  isCartOpen: boolean;
  isSearchOpen: boolean;
  toastMessage: string | null;
  setIsCartOpen: (open: boolean) => void;
  setIsSearchOpen: (open: boolean) => void;
  addToCart: (product: DbProduct, qty?: number, openDrawer?: boolean) => void;
  removeFromCart: (productId: number) => void;
  updateQuantity: (productId: number, qty: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: number) => void;
  isWishlisted: (productId: number) => boolean;
  recordViewed: (product: DbProduct) => void;
  applyCoupon: (code: string) => Promise<{ valid: boolean; message: string }>;
  removeCoupon: () => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  logout: () => Promise<void>;
  stockByProductId: Record<number, number>;
  stockNotices: Record<number, string>;
  setProductStockNotice: (productId: number, msg: string) => void;
  syncProductStock: (productId: number, fallbackStock?: number) => Promise<number>;
  cartCount: number;
  cartSubtotal: number;
  gstRate: number;
  gstAmount: number;
  minOrderTotal: number;
  meetsMinOrder: boolean;
  amountToMinOrder: number;
  shippingCost: number;
  discountAmount: number;
  cartTotal: number;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [lastViewed, setLastViewed] = useState<DbProduct[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>({
    flatCost: 300,
    flatEnabled: true,
    freeTotal: 10000,
    freeEnabled: true,
    minOrderTotal: 3000,
    gstRate: 5,
  });
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [stockByProductId, setStockByProductId] = useState<Record<number, number>>({});
  const [stockNotices, setStockNotices] = useState<Record<number, string>>({});
  const noticeTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const toastMessage: string | null = null;
  const cartQueueRef = useRef<Promise<void>>(Promise.resolve());
  const cartSeqRef = useRef(0);

  const setProductStockNotice = useCallback((productId: number, msg: string) => {
    setStockNotices((prev) => ({ ...prev, [productId]: msg }));
    if (noticeTimersRef.current[productId]) {
      clearTimeout(noticeTimersRef.current[productId]);
    }
    noticeTimersRef.current[productId] = setTimeout(() => {
      setStockNotices((prev) => {
        if (!(productId in prev)) return prev;
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    }, 3200);
  }, []);

  const mergeStockFromItems = useCallback((items: { product: DbProduct }[]) => {
    setStockByProductId((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const it of items) {
        const pid = it.product?.productId;
        const qty = it.product?.quantity;
        if (pid && typeof qty === "number" && next[pid] !== qty) {
          next[pid] = Math.max(0, qty);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const enqueueCartSync = useCallback(
    (task: () => Promise<Response>) => {
      const seq = ++cartSeqRef.current;
      cartQueueRef.current = cartQueueRef.current
        .then(async () => {
          const res = await task();
          if (!res.ok && res.status !== 409) return;
          const data = await res.json();
          if (typeof data.productId === "number" && typeof data.maxStock === "number") {
            const maxQty = Math.max(0, data.maxStock);
            setStockByProductId((prev) => ({ ...prev, [data.productId]: maxQty }));
            if (res.status === 409 && data.error) {
              setProductStockNotice(data.productId, String(data.error));
            } else if (data.clamped && data.notice) {
              setProductStockNotice(data.productId, String(data.notice));
            }
          }
          if (seq === cartSeqRef.current && Array.isArray(data.items)) {
            mergeStockFromItems(data.items);
            setCart(data.items);
          }
        })
        .catch(() => { });
    },
    [mergeStockFromItems, setProductStockNotice]
  );

  const loadDbCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          const normalized = data.items.map((it: { product: DbProduct; quantity: number }) => ({
            product: it.product,
            quantity: it.quantity,
          }));
          mergeStockFromItems(normalized);
          setCart(normalized);
        }
      }
    } catch {
      // ignore network glitches
    }
  }, [mergeStockFromItems]);

  const syncProductStock = useCallback(
    async (productId: number, fallbackStock = 0): Promise<number> => {
      try {
        const res = await fetch(`/api/products?ids=${productId}`, { cache: "no-store" });
        if (!res.ok) return fallbackStock;
        const data = await res.json();
        const found = Array.isArray(data.products) ? data.products[0] : null;
        if (!found || typeof found.quantity !== "number") {
          setStockByProductId((prev) => ({ ...prev, [productId]: 0 }));
          return 0;
        }
        const live = Math.max(0, Number(found.quantity));
        setStockByProductId((prev) => ({ ...prev, [productId]: live }));
        return live;
      } catch {
        return fallbackStock;
      }
    },
    []
  );

  const loadDbWishlist = useCallback(async (loggedIn: boolean) => {
    if (!loggedIn) {
      setWishlist([]);
      return;
    }
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.productIds)) {
          setWishlist(data.productIds);
        }
      }
    } catch { }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const u = data.user || null;
        setUser(u);
        await Promise.all([loadDbCart(), loadDbWishlist(Boolean(u))]);
      }
    } catch {
      // ignore
    }
  }, [loadDbCart, loadDbWishlist]);

  useEffect(() => {
    try {
      const savedViewed = localStorage.getItem("fashionalley_last_viewed");
      if (savedViewed) setLastViewed(JSON.parse(savedViewed));
    } catch { }

    refreshUser();

    fetch("/api/cart/shipping", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.shipping) setShippingConfig(d.shipping);
      })
      .catch(() => { });
  }, [refreshUser]);

  const lastCatalogRefreshRef = useRef(0);

  useEffect(() => {
    const syncOnFocus = () => {
      if (document.visibilityState === "visible") {
        void loadDbCart();
        const isCatalogRoute =
          pathname === "/" ||
          pathname.startsWith("/category/") ||
          pathname.startsWith("/product/") ||
          pathname.startsWith("/search") ||
          pathname.startsWith("/info/");
        const now = Date.now();
        if (isCatalogRoute && now - lastCatalogRefreshRef.current > 3000) {
          lastCatalogRefreshRef.current = now;
          router.refresh();
        }
      }
    };
    window.addEventListener("focus", syncOnFocus);
    document.addEventListener("visibilitychange", syncOnFocus);
    return () => {
      window.removeEventListener("focus", syncOnFocus);
      document.removeEventListener("visibilitychange", syncOnFocus);
    };
  }, [loadDbCart, pathname, router]);

  useEffect(() => {
    if (isCartOpen) {
      void loadDbCart();
    }
  }, [isCartOpen, loadDbCart]);

  useEffect(() => {
    try {
      localStorage.setItem("fashionalley_last_viewed", JSON.stringify(lastViewed));
    } catch { }
  }, [lastViewed]);

  const showToast = useCallback((msg: string) => {
    void msg;
  }, []);

  const addToCart = (product: DbProduct, qty = 1, openDrawer = false) => {
    void openDrawer;
    if (product.quantity <= 0) return;
    // Optimistic update capped by live product stock + immediate MySQL oc_cart sync
    const maxAllowed = Math.max(1, product.quantity);
    setCart((prev) => {
      const existing = prev.find((c) => c.product.productId === product.productId);
      if (existing) {
        return prev.map((c) =>
          c.product.productId === product.productId
            ? { ...c, quantity: Math.min(maxAllowed, c.quantity + qty) }
            : c
        );
      }
      return [...prev, { product, quantity: Math.min(maxAllowed, qty) }];
    });

    enqueueCartSync(() =>
      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.productId, quantity: qty }),
      })
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((c) => c.product.productId !== productId));
    enqueueCartSync(() => fetch(`/api/cart?productId=${productId}`, { method: "DELETE" }));
  };

  const updateQuantity = (productId: number, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((c) => {
        if (c.product.productId !== productId) return c;
        const maxStock = c.product.quantity > 0 ? c.product.quantity : qty;
        return { ...c, quantity: Math.min(maxStock, qty) };
      })
    );
    enqueueCartSync(() =>
      fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: qty }),
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    enqueueCartSync(() => fetch("/api/cart", { method: "DELETE" }));
  };

  const toggleWishlist = (productId: number) => {
    if (!user) {
      showToast("Please sign in to like and save products");
      const target = pathname && pathname !== "/login" ? pathname : "/";
      router.push(`/login?redirect=${encodeURIComponent(target)}`);
      return;
    }

    fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    })
      .then(async (r) => {
        if (r.status === 401) {
          showToast("Please sign in to like and save products");
          router.push(`/login?redirect=${encodeURIComponent(pathname || "/")}`);
          return;
        }
        const data = await r.json();
        if (Array.isArray(data.productIds)) {
          setWishlist(data.productIds);
          showToast(data.saved ? "Saved to wishlist" : "Removed from wishlist");
        }
      })
      .catch(() => { });
  };

  const isWishlisted = (productId: number) => wishlist.includes(productId);

  const recordViewed = useCallback((product: DbProduct) => {
    setLastViewed((prev) => {
      const filtered = prev.filter((p) => p.productId !== product.productId);
      return [product, ...filtered].slice(0, 10);
    });
  }, []);

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartSubtotal = cart.reduce(
    (acc, i) => acc + i.product.effectivePrice * i.quantity,
    0
  );

  const applyCoupon = async (code: string) => {
    const res = await fetch("/api/cart/coupon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal: cartSubtotal }),
    });
    const data = await res.json();
    if (res.ok && data.valid) {
      setAppliedCoupon({
        code: data.code,
        discountAmount: data.discountAmount || 0,
        freeShipping: Boolean(data.freeShipping),
        message: data.message,
      });
      showToast(data.message);
      return { valid: true, message: data.message };
    }
    showToast(data.message || "Invalid coupon");
    return { valid: false, message: data.message || "Invalid coupon" };
  };

  const removeCoupon = () => setAppliedCoupon(null);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    await Promise.all([loadDbCart(), loadDbWishlist(false)]);
    router.refresh();
    showToast("Logged out");
  };

  const discountAmount = appliedCoupon
    ? Math.min(cartSubtotal, appliedCoupon.discountAmount)
    : 0;
  const taxableAmount = Math.max(0, cartSubtotal - discountAmount);
  const gstRate = shippingConfig.gstRate || 5;
  const gstAmount =
    cart.length === 0 ? 0 : Math.round(taxableAmount * (gstRate / 100));
  const minOrderTotal = shippingConfig.minOrderTotal || 3000;
  const meetsMinOrder = cartSubtotal >= minOrderTotal;
  const amountToMinOrder = Math.max(0, minOrderTotal - cartSubtotal);

  const shippingCost =
    cart.length === 0
      ? 0
      : (shippingConfig.freeEnabled && cartSubtotal >= shippingConfig.freeTotal) ||
        appliedCoupon?.freeShipping
        ? 0
        : shippingConfig.flatEnabled
          ? shippingConfig.flatCost
          : 0;

  const cartTotal =
    cart.length === 0 ? 0 : Math.max(0, taxableAmount + gstAmount + shippingCost);

  return (
    <StoreContext.Provider
      value={{
        cart,
        wishlist,
        lastViewed,
        user,
        shippingConfig,
        appliedCoupon,
        isCartOpen,
        isSearchOpen,
        toastMessage,
        setIsCartOpen,
        setIsSearchOpen,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        toggleWishlist,
        isWishlisted,
        recordViewed,
        applyCoupon,
        removeCoupon,
        refreshUser,
        refreshCart: loadDbCart,
        logout,
        stockByProductId,
        stockNotices,
        setProductStockNotice,
        syncProductStock,
        cartCount,
        cartSubtotal,
        gstRate,
        gstAmount,
        minOrderTotal,
        meetsMinOrder,
        amountToMinOrder,
        shippingCost,
        discountAmount,
        cartTotal,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
