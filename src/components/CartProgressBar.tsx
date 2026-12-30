"use client";

import React from "react";
import { Truck, AlertCircle, CheckCircle2 } from "lucide-react";

interface CartProgressBarProps {
  subtotal: number;
  minOrderTotal: number;
  freeTotal: number;
  freeEnabled: boolean;
  compact?: boolean;
}

export function CartProgressBar({
  subtotal,
  minOrderTotal,
  freeTotal,
  freeEnabled,
  compact = false,
}: CartProgressBarProps) {
  const belowMin = subtotal < minOrderTotal;
  const toMin = Math.max(0, minOrderTotal - subtotal);
  const toFree = Math.max(0, freeTotal - subtotal);
  const freeUnlocked = freeEnabled && subtotal >= freeTotal;

  let progress = 100;
  if (belowMin) {
    progress = Math.min(100, Math.round((subtotal / Math.max(1, minOrderTotal)) * 100));
  } else if (freeEnabled && !freeUnlocked) {
    progress = Math.min(100, Math.round((subtotal / Math.max(1, freeTotal)) * 100));
  }

  return (
    <div
      className={`${
        compact ? "px-6 py-3 border-b" : "p-4 rounded-2xl border"
      } ${
        belowMin
          ? "bg-amber-50/90 border-amber-200"
          : freeUnlocked
            ? "bg-emerald-50/85 border-emerald-200"
            : "bg-blush-soft/75 border-blush/60"
      }`}
    >
      <p
        className={`text-xs font-semibold flex items-center ${
          compact ? "justify-center" : "justify-start"
        } gap-1.5 mb-2 ${
          belowMin
            ? "text-amber-900"
            : freeUnlocked
              ? "text-emerald-800"
              : "text-espresso"
        }`}
      >
        {belowMin ? (
          <>
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Add ₹{toMin.toLocaleString("en-IN")} more to meet the ₹
              {minOrderTotal.toLocaleString("en-IN")} minimum order
            </span>
          </>
        ) : freeUnlocked ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Free Shipping unlocked!</span>
          </>
        ) : freeEnabled ? (
          <>
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span>
              Add ₹{toFree.toLocaleString("en-IN")} more for Free Shipping (₹
              {freeTotal.toLocaleString("en-IN")}+)
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Minimum order met — ready to checkout!</span>
          </>
        )}
      </p>

      <div className="w-full h-1.5 bg-white/85 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            belowMin
              ? "bg-amber-600"
              : freeUnlocked
                ? "bg-emerald-600"
                : "bg-espresso"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
