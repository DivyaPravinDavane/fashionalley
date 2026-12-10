"use client";

interface NativeHandoffBridge {
  openCheckout?: (url: string) => void;
  openInChrome?: (url: string) => void;
  openExternalUrl?: (url: string) => void;
}

interface HandoffWindow extends Window {
  FashionAlleyApp?: NativeHandoffBridge;
  Android?: NativeHandoffBridge;
  ReactNativeWebView?: {
    postMessage: (message: string) => void;
  };
  webkit?: {
    messageHandlers?: {
      openCheckout?: { postMessage: (payload: { url: string }) => void };
      openInChrome?: { postMessage: (payload: { url: string }) => void };
    };
  };
  __requestCheckoutHandoff?: (nextPath?: string) => Promise<string | null>;
}

/**
 * Returns true when the storefront is running inside a native app WebView that exposes
 * an external Chrome handoff bridge.
 */
export function hasNativeChromeBridge(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as HandoffWindow;
  return Boolean(
    w.FashionAlleyApp?.openCheckout ||
      w.FashionAlleyApp?.openInChrome ||
      w.FashionAlleyApp?.openExternalUrl ||
      w.Android?.openCheckout ||
      w.Android?.openInChrome ||
      w.Android?.openExternalUrl ||
      w.ReactNativeWebView?.postMessage ||
      w.webkit?.messageHandlers?.openCheckout ||
      w.webkit?.messageHandlers?.openInChrome
  );
}

/**
 * Calls POST /api/auth/handoff using the WebView's existing HttpOnly sign-in cookie
 * and returns a random, 60-second, single-use Chrome handoff URL.
 */
export async function requestCheckoutHandoffUrl(
  nextPath = "/checkout"
): Promise<{ url?: string; requireLogin?: boolean; error?: string }> {
  try {
    const res = await fetch("/api/auth/handoff", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ next: nextPath }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      return { requireLogin: true, error: data.error || "Please sign in first." };
    }
    if (!res.ok || !data.url) {
      return { error: data.error || "Unable to create checkout handoff link." };
    }
    return { url: String(data.url) };
  } catch {
    return { error: "Network error while creating checkout handoff link." };
  }
}

/**
 * Hands a single-use checkout URL to the native app bridge so the app opens it in Chrome.
 */
export function dispatchHandoffUrlToApp(url: string): boolean {
  if (typeof window === "undefined") return false;
  const w = window as HandoffWindow;

  if (w.FashionAlleyApp?.openCheckout) {
    w.FashionAlleyApp.openCheckout(url);
    return true;
  }
  if (w.FashionAlleyApp?.openInChrome) {
    w.FashionAlleyApp.openInChrome(url);
    return true;
  }
  if (w.FashionAlleyApp?.openExternalUrl) {
    w.FashionAlleyApp.openExternalUrl(url);
    return true;
  }
  if (w.Android?.openCheckout) {
    w.Android.openCheckout(url);
    return true;
  }
  if (w.Android?.openInChrome) {
    w.Android.openInChrome(url);
    return true;
  }
  if (w.Android?.openExternalUrl) {
    w.Android.openExternalUrl(url);
    return true;
  }
  if (w.webkit?.messageHandlers?.openCheckout) {
    w.webkit.messageHandlers.openCheckout.postMessage({ url });
    return true;
  }
  if (w.webkit?.messageHandlers?.openInChrome) {
    w.webkit.messageHandlers.openInChrome.postMessage({ url });
    return true;
  }
  if (w.ReactNativeWebView?.postMessage) {
    w.ReactNativeWebView.postMessage(
      JSON.stringify({ type: "OPEN_CHECKOUT_IN_CHROME", url })
    );
    return true;
  }
  return false;
}

/**
 * Handles tapping Checkout / Buy Now:
 * - If not logged in: sends user to /login?redirect=/checkout.
 * - If inside native app WebView bridge: creates a one-time 60s sign-in handoff URL
 *   and passes it to the app to open in Chrome.
 * - In normal browsers: navigates directly to /checkout.
 */
export async function navigateToCheckoutWithHandoff(params: {
  isLoggedIn: boolean;
  push: (href: string) => void;
  onBeforeNavigate?: () => void;
}): Promise<void> {
  params.onBeforeNavigate?.();

  if (!params.isLoggedIn) {
    params.push("/login?redirect=/checkout");
    return;
  }

  if (hasNativeChromeBridge()) {
    const res = await requestCheckoutHandoffUrl("/checkout");
    if (res.requireLogin) {
      params.push("/login?redirect=/checkout");
      return;
    }
    if (res.url && dispatchHandoffUrlToApp(res.url)) {
      return;
    }
  }

  params.push("/checkout");
}
