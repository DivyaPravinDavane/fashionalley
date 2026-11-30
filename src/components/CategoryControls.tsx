"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";

const PRICE_RANGES: { label: string; min?: number; max?: number }[] = [
  { label: "All Prices" },
  { label: "Under ₹200", max: 200 },
  { label: "₹200 – ₹500", min: 200, max: 500 },
  { label: "₹500 – ₹1,000", min: 500, max: 1000 },
  { label: "Above ₹1,000", min: 1000 },
];

function formatActiveRange(minPrice?: number, maxPrice?: number): string | null {
  if (!minPrice && !maxPrice) return null;
  const preset = PRICE_RANGES.find(
    (r) => (r.min || undefined) === minPrice && (r.max || undefined) === maxPrice
  );
  if (preset) return preset.label;
  if (minPrice && maxPrice) return `₹${minPrice} – ₹${maxPrice}`;
  if (minPrice) return `₹${minPrice}+`;
  return `Under ₹${maxPrice}`;
}

export function CategoryControls({
  categoryId,
  sort,
  totalProducts,
  minPrice,
  maxPrice,
}: {
  categoryId: number;
  sort: string;
  totalProducts: number;
  minPrice?: number;
  maxPrice?: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);
  const [customMin, setCustomMin] = useState(minPrice ? String(minPrice) : "");
  const [customMax, setCustomMax] = useState(maxPrice ? String(maxPrice) : "");
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCustomMin(minPrice ? String(minPrice) : "");
    setCustomMax(maxPrice ? String(maxPrice) : "");
  }, [minPrice, maxPrice]);

  useEffect(() => {
    if (!filterOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [filterOpen]);

  const navigateWithParams = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    params.set("page", "1");
    router.push(`/category/${categoryId}?${params.toString()}`);
  };

  const updateSort = (newSort: string) => {
    navigateWithParams((params) => params.set("sort", newSort));
  };

  const applyPriceRange = (min?: number, max?: number) => {
    navigateWithParams((params) => {
      if (min && min > 0) params.set("min", String(min));
      else params.delete("min");
      if (max && max > 0) params.set("max", String(max));
      else params.delete("max");
    });
    setFilterOpen(false);
  };

  const handleCustomApply = (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = Number(customMin);
    const maxVal = Number(customMax);
    applyPriceRange(
      Number.isFinite(minVal) && minVal > 0 ? Math.floor(minVal) : undefined,
      Number.isFinite(maxVal) && maxVal > 0 ? Math.floor(maxVal) : undefined
    );
  };

  const activeLabel = formatActiveRange(minPrice, maxPrice);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-y border-blush/60 mb-6">
      <p className="text-xs text-cocoa/70">
        Showing <strong className="text-espresso">{totalProducts}</strong> products in this category
      </p>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Price Range Filter Popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium border transition-colors ${
              activeLabel
                ? "bg-espresso text-ivory border-espresso"
                : "bg-white text-espresso border-blush hover:bg-blush-soft/60"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{activeLabel ? `Filter: ${activeLabel}` : "Filters"}</span>
          </button>

          {activeLabel && (
            <button
              type="button"
              onClick={() => applyPriceRange(undefined, undefined)}
              aria-label="Clear price filter"
              className="ml-1.5 inline-flex items-center justify-center w-7 h-7 rounded-full bg-blush-soft text-espresso hover:bg-blush transition-colors align-middle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {filterOpen && (
            <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-72 rounded-2xl bg-ivory border border-blush/70 shadow-luxe p-4 z-40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-espresso">
                  Price Range
                </span>
                {activeLabel && (
                  <button
                    type="button"
                    onClick={() => applyPriceRange(undefined, undefined)}
                    className="text-[11px] font-medium text-cocoa/70 hover:text-espresso underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {PRICE_RANGES.map((range) => {
                  const isSelected =
                    (range.min || undefined) === minPrice &&
                    (range.max || undefined) === maxPrice;
                  return (
                    <button
                      key={range.label}
                      type="button"
                      onClick={() => applyPriceRange(range.min, range.max)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-colors ${
                        isSelected
                          ? "bg-espresso text-ivory border-espresso"
                          : "bg-white text-espresso border-blush/70 hover:bg-blush-soft/70"
                      }`}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleCustomApply} className="pt-2 border-t border-blush/50 space-y-2">
                <span className="block text-[11px] font-medium text-cocoa/70">
                  Custom Range (₹)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={customMin}
                    onChange={(e) => setCustomMin(e.target.value)}
                    placeholder="Min"
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-blush text-xs text-espresso focus:outline-none focus:border-espresso"
                  />
                  <span className="text-xs text-cocoa/50">–</span>
                  <input
                    type="number"
                    min={0}
                    value={customMax}
                    onChange={(e) => setCustomMax(e.target.value)}
                    placeholder="Max"
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-blush text-xs text-espresso focus:outline-none focus:border-espresso"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-espresso text-ivory text-xs font-semibold hover:bg-cocoa shrink-0"
                  >
                    Go
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Sort Selector */}
        <div className="inline-flex items-center gap-2 bg-white border border-blush rounded-full px-4 py-2">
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
    </div>
  );
}
