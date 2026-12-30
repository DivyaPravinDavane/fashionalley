"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2, CheckCircle2, ArrowLeft } from "lucide-react";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "verify" | "done">("request");
  const [identifier, setIdentifier] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send reset code.");
      setMaskedEmail(data.maskedEmail || "");
      setInfoMsg(data.message || "Verification code sent to your registered email.");
      setStep("verify");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password reset failed.");
      setStep("done");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
      <div className="p-8 rounded-3xl bg-white/90 border border-blush/60 shadow-soft space-y-6">
        <div className="text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
            FASHION ALLEY ACCOUNT
          </span>
          <h1 className="mt-2 font-serif text-3xl text-espresso">
            Reset Password
          </h1>
          <p className="mt-1 text-xs text-cocoa/70">
            {step === "request"
              ? "Enter your registered email address or phone number to receive a 6-digit verification code."
              : step === "verify"
                ? `Enter the 6-digit code sent to ${maskedEmail || "your email"} and choose a new password.`
                : "Your password has been reset."}
          </p>
        </div>

        {step === "done" ? (
          <div className="py-4 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm text-espresso font-medium">
              Password updated successfully!
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center w-full py-3.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Sign In Now
            </Link>
          </div>
        ) : step === "request" ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Registered Email or Phone Number *"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>{loading ? "Sending Code..." : "Send Verification Code"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            {infoMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 px-3.5 py-2.5 rounded-xl border border-emerald-200">
                {infoMsg}
              </p>
            )}

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-Digit Verification Code *"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm tracking-widest font-semibold text-espresso focus:outline-none focus:border-espresso"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 characters) *"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />
            <input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password *"
              className="w-full px-4 py-3 rounded-xl bg-ivory border border-blush text-sm text-espresso focus:outline-none focus:border-espresso"
            />

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-espresso hover:bg-cocoa text-ivory text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>{loading ? "Updating Password..." : "Update Password"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("request");
                setError(null);
              }}
              className="w-full text-xs text-cocoa/70 hover:text-espresso underline"
            >
              Use a different email / phone or resend code
            </button>
          </form>
        )}

        <div className="text-center pt-1">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
