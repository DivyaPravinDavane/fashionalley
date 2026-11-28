"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useStore } from "@/context/StoreContext";

interface LogoutButtonProps {
  variant?: "outline" | "solid";
  className?: string;
}

/** Shared client Log Out button for customer account, orders, and ledger pages. */
export function LogoutButton({ variant = "outline", className = "" }: LogoutButtonProps) {
  const { logout } = useStore();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const base =
    variant === "solid"
      ? "bg-espresso hover:bg-cocoa text-ivory"
      : "bg-white hover:bg-blush-soft border border-blush text-espresso";

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${base} ${className}`}
    >
      <LogOut className="w-3.5 h-3.5" />
      <span>Log Out</span>
    </button>
  );
}
