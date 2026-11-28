"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown } from "lucide-react";

export function CategoryControls({
  categoryId,
  sort,
  totalProducts,
}: {
  categoryId: number;
  sort: string;
  totalProducts: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateSort = (newSort: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", newSort);
    params.set("page", "1");
    router.push(`/category/${categoryId}?${params.toString()}`);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-y border-blush/60 mb-6">
      <p className="text-xs text-cocoa/70">
        Showing <strong className="text-espresso">{totalProducts}</strong> products in this category
      </p>

      <div className="inline-flex items-center gap-2 bg-white border border-blush rounded-full px-4 py-2 self-start sm:self-auto">
        <ArrowUpDown className="w-3.5 h-3.5 text-espresso/70" />
        <select
          value={sort}
          onChange={(e) => updateSort(e.target.value)}
          aria-label="Sort products"
          className="bg-transparent text-xs font-medium text-espresso focus:outline-none cursor-pointer"
        >
          <option value="latest">Sort: Latest</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="name-asc">Name: A to Z</option>
        </select>
      </div>
    </div>
  );
}
