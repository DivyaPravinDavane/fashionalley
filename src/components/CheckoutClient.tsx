"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { CheckCircle2, Lock, ShoppingBag, CreditCard, Truck, Loader2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { handleOcImageError } from "@/lib/ocImage";
import type { IndiaZone } from "@/lib/catalog";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

function ensureRazorpayScript(): Promise<boolean> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      setTimeout(() => resolve(Boolean(window.Razorpay)), 2500);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return raw.trim();
}

export function CheckoutClient({ zones }: { zones: IndiaZone[] }) {
  const router = useRouter();
  const {
    cart,
    user,
    cartSubtotal,
    gstRate,
    gstAmount,
    minOrderTotal,
    meetsMinOrder,
    amountToMinOrder,
    discountAmount,
    shippingCost,
    cartTotal,
    appliedCoupon,
    clearCart,
    refreshCart,
    showToast,
  } = useStore();

  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [zoneId, setZoneId] = useState<number>(zones[0]?.zoneId || 1475);
  const [company, setCompany] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [comment, setComment] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: number;
    total: number;
    method: string;
  } | null>(null);

  const sessionTokenRef = useRef<string>("");
  const draftOrderIdRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const visitRecordedRef = useRef<boolean>(false);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  // Record checkout visit in OpenCart (oc_order) & fa_checkout_sessions as NOT_PAID as soon as user visits /checkout
  useEffect(() => {
    if (!user || cart.length === 0 || completedRef.current || visitRecordedRef.current) {
      return;
    }
    visitRecordedRef.current = true;

    let savedToken = "";
    let savedOrderId = 0;
    try {
      const stored = window.sessionStorage.getItem("fa_checkout_session_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.customerId === user.customerId) {
          savedToken = String(parsed.sessionToken || "");
          savedOrderId = Number(parsed.opencartOrderId || 0);
        }
      }
    } catch {
      // ignore storage errors
    }

    sessionTokenRef.current = savedToken;
    draftOrderIdRef.current = savedOrderId;

    const itemsPayload = cart.map((c) => ({
      productId: c.product.productId,
      quantity: c.quantity,
    }));

    fetch("/api/checkout/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "visit",
        sessionToken: savedToken || undefined,
        opencartOrderId: savedOrderId || undefined,
        customer: {
          firstname: firstname || user.firstname,
          lastname: lastname || user.lastname || ".",
          email: email || user.email,
          telephone: telephone || user.telephone,
          address1,
          address2,
          city,
          postcode,
          zoneId: Number(zoneId),
          zoneName: zones.find((z) => z.zoneId === Number(zoneId))?.name || "Delhi",
          company: company.trim(),
          gstNumber: gstNumber.trim(),
          couponCode: appliedCoupon?.code || "",
        },
        items: itemsPayload,
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d.sessionToken) {
          sessionTokenRef.current = String(d.sessionToken);
          draftOrderIdRef.current = Number(d.opencartOrderId || 0);
          try {
            window.sessionStorage.setItem(
              "fa_checkout_session_v1",
              JSON.stringify({
                customerId: user.customerId,
                sessionToken: sessionTokenRef.current,
                opencartOrderId: draftOrderIdRef.current,
              })
            );
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {});
  }, [user, cart, appliedCoupon, firstname, lastname, email, telephone, address1, address2, city, postcode, zoneId, company, gstNumber, zones]);

  // If user closes tab or navigates away without paying, mark session abandoned (NOT_PAID / Un-Paid)
  useEffect(() => {
    const notifyAbandoned = () => {
      if (completedRef.current) return;
      if (!sessionTokenRef.current && !draftOrderIdRef.current) return;
      const payload = JSON.stringify({
        action: "abandoned",
        sessionToken: sessionTokenRef.current,
        opencartOrderId: draftOrderIdRef.current,
      });
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon("/api/checkout/session", payload);
      }
    };

    window.addEventListener("pagehide", notifyAbandoned);
    return () => {
      window.removeEventListener("pagehide", notifyAbandoned);
      notifyAbandoned();
    };
  }, []);

  useEffect(() => {
    if (user) {
      setFirstname((v) => v || user.firstname);
      setLastname((v) => v || user.lastname);
      setEmail((v) => v || user.email);
      setTelephone((v) => v || user.telephone);
    }
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.address) {
          setAddress1((v) => v || d.address.address_1 || "");
          setAddress2((v) => v || d.address.address_2 || "");
          setCity((v) => v || d.address.city || "");
          setPostcode((v) => v || d.address.postcode || "");
          if (d.address.company) setCompany((v) => v || d.address.company || "");
          if (d.address.zone_id) setZoneId(Number(d.address.zone_id));
          if (d.address.custom_field) {
            try {
              const parsed = JSON.parse(String(d.address.custom_field));
              if (parsed && typeof parsed["2"] === "string" && parsed["2"].trim()) {
                setGstNumber((v) => v || parsed["2"].trim().toUpperCase());
              }
            } catch {
              // ignore non-JSON custom_field
            }
          }
        }
      })
      .catch(() => {});
  }, [user]);

  const selectedZone = zones.find((z) => z.zoneId === Number(zoneId));

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      router.push("/login?redirect=/checkout");
      return;
    }
    if (cart.length === 0) {
      setErrorMsg("Your cart is empty.");
      return;
    }

    if (!meetsMinOrder) {
      setErrorMsg(
        `Minimum order value is ₹${minOrderTotal.toLocaleString("en-IN")}. Please add ₹${amountToMinOrder.toLocaleString("en-IN")} more to your cart.`
      );
      return;
    }

    const outOfStockItem = cart.find(
      (c) => c.product.quantity <= 0 || c.quantity > c.product.quantity
    );
    if (outOfStockItem) {
      setErrorMsg(
        outOfStockItem.product.quantity <= 0
          ? `"${outOfStockItem.product.name}" is out of stock. Please remove it from your cart.`
          : `Only ${outOfStockItem.product.quantity} left in stock for "${outOfStockItem.product.name}". Please update your cart quantity.`
      );
      void refreshCart();
      return;
    }

    const itemsPayload = cart.map((c) => ({
      productId: c.product.productId,
      quantity: c.quantity,
    }));

    const customerPayload = {
      firstname,
      lastname: lastname || ".",
      email,
      telephone,
      address1,
      address2,
      city,
      postcode,
      zoneId: Number(zoneId),
      zoneName: selectedZone?.name || "Delhi",
      company: company.trim(),
      gstNumber: gstNumber.trim(),
      comment,
      couponCode: appliedCoupon?.code || "",
    };

    setSubmitting(true);
    try {
      if (paymentMethod === "cod") {
        const res = await fetch("/api/orders/cod", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer: customerPayload,
            items: itemsPayload,
            opencartOrderId: draftOrderIdRef.current || 0,
            sessionToken: sessionTokenRef.current || "",
          }),
        });
        const data = await res.json();
        if (res.status === 401) {
          router.push("/login?redirect=/checkout");
          return;
        }
        if (!res.ok) throw new Error(data.error || "Order failed");
        completedRef.current = true;
        try {
          window.sessionStorage.removeItem("fa_checkout_session_v1");
        } catch {}
        clearCart();
        setConfirmedOrder({
          orderId: data.orderId,
          total: data.total,
          method: "Cash On Delivery",
        });
        return;
      }

      // 1. Create or reuse pre-payment Un-Paid OpenCart order + Razorpay Order server-side
      const orderRes = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: customerPayload,
          items: itemsPayload,
          couponCode: appliedCoupon?.code || "",
          opencartOrderId: draftOrderIdRef.current || 0,
          sessionToken: sessionTokenRef.current || "",
        }),
      });
      const orderData = await orderRes.json();
      if (orderRes.status === 401) {
        router.push("/login?redirect=/checkout");
        return;
      }
      if (!orderRes.ok) {
        throw new Error(orderData.error || "Could not create Razorpay order.");
      }

      if (orderData.opencartOrderId) {
        draftOrderIdRef.current = Number(orderData.opencartOrderId);
      }

      const scriptReady = await ensureRazorpayScript();
      if (!scriptReady || !window.Razorpay) {
        throw new Error("Could not load Razorpay Checkout. Please check your internet connection.");
      }

      const siteOrigin =
        typeof window !== "undefined" ? `${window.location.origin}/` : orderData.siteUrl || "https://new.fashionalley.co.in/";

      // 2. Open Live Razorpay Checkout Modal (Google Pay, PhonePe, Paytm, UPI QR, Cards, NetBanking)
      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency,
        name: "Fashion Alley",
        image: `${siteOrigin}images/banner-story.jpg`,
        description: `Order Payment (${cart.length} ${cart.length === 1 ? "item" : "items"})`,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: `${firstname} ${lastname}`.trim(),
          email: email.trim(),
          contact: formatIndianPhone(telephone),
        },
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
          paylater: true,
        },
        retry: {
          enabled: true,
          max_count: 3,
        },
        notes: {
          store: "Fashion Alley",
          site_url: orderData.siteUrl || "https://new.fashionalley.co.in/",
          opencart_order_id: orderData.opencartOrderId ? String(orderData.opencartOrderId) : "",
          city: city.trim(),
        },
        theme: { color: "#482B25" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                opencartOrderId: orderData.opencartOrderId || draftOrderIdRef.current || 0,
                sessionToken: sessionTokenRef.current || "",
                customer: customerPayload,
                items: itemsPayload,
              }),
            });
            const verData = await verRes.json();
            if (!verRes.ok) throw new Error(verData.error || "Payment verification failed");
            completedRef.current = true;
            try {
              window.sessionStorage.removeItem("fa_checkout_session_v1");
            } catch {}
            clearCart();
            setConfirmedOrder({
              orderId: verData.orderId,
              total: verData.total,
              method: verData.paymentMethod || "Razorpay Paid Online",
            });
            showToast(`Order #${verData.orderId} confirmed!`);
          } catch (verifyErr: unknown) {
            setErrorMsg(
              verifyErr instanceof Error ? verifyErr.message : "Payment verification failed"
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setSubmitting(false);
            if (!completedRef.current) {
              fetch("/api/checkout/session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "missed_payment",
                  sessionToken: sessionTokenRef.current || "",
                  opencartOrderId: orderData.opencartOrderId || draftOrderIdRef.current || 0,
                  razorpayOrderId: orderData.razorpayOrderId || "",
                  reason: "Customer closed Razorpay checkout popup without paying",
                }),
              }).catch(() => {});
            }
          },
        },
      });

      rzp.on("payment.failed", (resp) => {
        const failReason =
          resp?.error?.description ||
          "Payment was not completed. Please try Google Pay, UPI, or Card again.";
        setErrorMsg(failReason);
        setSubmitting(false);
        fetch("/api/checkout/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "payment_failed",
            sessionToken: sessionTokenRef.current || "",
            opencartOrderId: orderData.opencartOrderId || draftOrderIdRef.current || 0,
            razorpayOrderId: orderData.razorpayOrderId || "",
            reason: failReason,
          }),
        }).catch(() => {});
      });

      rzp.open();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Checkout failed.");
      void refreshCart();
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-3xl bg-white/90 border border-blush shadow-luxe p-8 sm:p-10 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-blush-soft flex items-center justify-center text-espresso">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            ORDER SAVED TO DATABASE
          </span>
          <h1 className="font-serif text-3xl text-espresso">
            Thank you for shopping with Fashion Alley!
          </h1>
          <p className="text-sm text-cocoa/80">
            Order ID: <strong className="text-espresso">#{confirmedOrder.orderId}</strong> ·{" "}
            {confirmedOrder.method} · Total{" "}
            <strong className="text-espresso">
              ₹{confirmedOrder.total.toLocaleString("en-IN")}
            </strong>
          </p>
          <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="/orders"
              className="px-7 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold uppercase tracking-wider"
            >
              View My Orders
            </Link>
            <Link
              href="/"
              className="px-7 py-3 rounded-full bg-blush-soft text-espresso text-xs font-semibold uppercase tracking-wider"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
              SECURE CHECKOUT
            </span>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl text-espresso">
              Checkout
            </h1>
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="max-w-md mx-auto py-16 px-6 rounded-3xl bg-white/80 border border-blush/50 text-center">
            <ShoppingBag className="w-8 h-8 text-espresso mx-auto mb-3" />
            <p className="font-serif text-xl text-espresso mb-4">Your cart is empty</p>
            <Link
              href="/search"
              className="px-6 py-3 rounded-full bg-espresso text-ivory text-xs font-semibold"
            >
              Shop Catalog
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleCheckout}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* Left: Single-Form Customer & Delivery Details */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-card space-y-5">
              <h2 className="font-serif text-2xl text-espresso">
                1. Shipping &amp; Contact Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={firstname}
                  onChange={(e) => setFirstname(e.target.value)}
                  placeholder="First Name *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  required
                  value={lastname}
                  onChange={(e) => setLastname(e.target.value)}
                  placeholder="Last Name *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="tel"
                  required
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="Phone Number *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
              </div>

              <input
                type="text"
                required
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                placeholder="House No., Floor, Building & Street *"
                className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
              />
              <input
                type="text"
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                placeholder="Landmark / Locality (Optional)"
                className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(Number(e.target.value))}
                  aria-label="State"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                >
                  {zones.map((z) => (
                    <option key={z.zoneId} value={z.zoneId}>
                      {z.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                  placeholder="PIN Code *"
                  className="px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <input
                  type="text"
                  maxLength={60}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company Name (Optional)"
                  className="w-full px-3.5 sm:px-4 py-3 rounded-xl bg-ivory border border-blush text-xs sm:text-sm text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  maxLength={15}
                  value={gstNumber}
                  onChange={(e) =>
                    setGstNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  placeholder="GST Number (Optional)"
                  className="w-full px-3.5 sm:px-4 py-3 rounded-xl bg-ivory border border-blush text-xs sm:text-sm text-espresso focus:outline-none focus:border-espresso"
                />
              </div>

              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Order note or delivery instructions (optional)"
                className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
              />

              <div className="pt-3 border-t border-blush/50 space-y-3">
                <h2 className="font-serif text-xl text-espresso">2. Payment Method</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("razorpay")}
                    className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      paymentMethod === "razorpay"
                        ? "bg-blush-soft border-espresso shadow-xs"
                        : "bg-ivory border-blush"
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-espresso shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-espresso">
                        Razorpay Online (Live)
                      </p>
                      <p className="text-[11px] text-cocoa/70">
                        Google Pay, PhonePe, Paytm, UPI QR &amp; Cards
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cod")}
                    className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      paymentMethod === "cod"
                        ? "bg-blush-soft border-espresso shadow-xs"
                        : "bg-ivory border-blush"
                    }`}
                  >
                    <Truck className="w-5 h-5 text-espresso shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-espresso">
                        Cash On Delivery
                      </p>
                      <p className="text-[11px] text-cocoa/70">
                        Pay when your parcel arrives
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Order Summary + Pay Button */}
            <div className="lg:col-span-5 p-6 sm:p-7 rounded-3xl bg-white/90 border border-blush/60 shadow-soft space-y-5">
              <h2 className="font-serif text-2xl text-espresso">Order Summary</h2>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {cart.map(({ product, quantity }) => (
                  <div
                    key={product.productId}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.image}
                        alt={product.name}
                        onError={handleOcImageError}
                        className="w-12 h-12 rounded-lg object-cover bg-blush-soft shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-espresso truncate">{product.name}</p>
                        <p className="text-cocoa/60">Qty: {quantity}</p>
                      </div>
                    </div>
                    <span className="font-bold text-espresso shrink-0">
                      ₹{(product.effectivePrice * quantity).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 text-sm border-t border-blush/50 pt-4">
                <div className="flex justify-between text-cocoa/80">
                  <span>Sub-Total</span>
                  <span>₹{cartSubtotal.toLocaleString("en-IN")}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span>-₹{discountAmount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between text-cocoa/80">
                  <span>GST ({gstRate}%)</span>
                  <span>₹{gstAmount.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-cocoa/80">
                  <span>Shipping</span>
                  <span>
                    {shippingCost === 0
                      ? "FREE"
                      : `₹${shippingCost.toLocaleString("en-IN")}`}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-blush/60 text-lg font-bold text-espresso">
                  <span>Total Payable</span>
                  <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                </div>
              </div>

              {!meetsMinOrder && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <p className="font-semibold">
                    Add ₹{amountToMinOrder.toLocaleString("en-IN")} more to meet the ₹
                    {minOrderTotal.toLocaleString("en-IN")} minimum order.
                  </p>
                  <Link
                    href="/search"
                    className="inline-block underline font-semibold text-espresso"
                  >
                    Continue shopping →
                  </Link>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !meetsMinOrder}
                className="w-full py-4 rounded-full bg-espresso hover:bg-cocoa disabled:opacity-50 disabled:cursor-not-allowed text-ivory text-xs font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors shadow-soft"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      {paymentMethod === "razorpay"
                        ? `Pay ₹${cartTotal.toLocaleString("en-IN")} with Razorpay`
                        : `Place COD Order · ₹${cartTotal.toLocaleString("en-IN")}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </>
  );
}
