import Link from "next/link";
import { Search } from "lucide-react";
import { searchProducts } from "@/lib/catalog";
import { DbProductCard } from "@/components/DbProductCard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string; page?: string };
}) {
  const q = (searchParams.q || "").trim();
  const page = Math.max(1, Number(searchParams.page || 1));
  const data = await searchProducts(q, page, 24);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-10 lg:py-14">
      <div className="max-w-2xl mx-auto text-center mb-6 sm:mb-10">
        <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-[0.22em] text-espresso/65">
          SEARCH CATALOG
        </span>
        <h1 className="sm:mt-2 font-serif text-2xl sm:text-4xl text-espresso">
          {q ? `Results for "${q}"` : "Explore All Products"}
        </h1>

        <form
          action="/search"
          method="GET"
          className="mt-3 sm:mt-6 flex items-center bg-white rounded-full p-1 sm:p-1.5 border border-blush shadow-card"
        >
          <Search className="w-4 h-4 text-espresso/60 ml-4 shrink-0" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search hair claws, scrunchies, pearl pins, gift combos..."
            className="flex-1 bg-transparent px-3 py-2 text-sm text-espresso focus:outline-none"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold hover:bg-cocoa transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      <p className="text-xs text-cocoa/65 mb-5">
        Found <strong className="text-espresso">{data.total}</strong> matching items
      </p>

      {data.products.length === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-white/80 border border-blush/50">
          <p className="font-serif text-2xl text-espresso mb-2">
            No products matched &ldquo;{q}&rdquo;
          </p>
          <Link
            href="/search"
            className="inline-block mt-3 px-6 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold"
          >
            Show All Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {data.products.map((product, idx) => (
            <DbProductCard key={product.productId} product={product} index={idx} />
          ))}
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-3">
          {page > 1 && (
            <Link
              href={`/search?q=${encodeURIComponent(q)}&page=${page - 1}`}
              className="px-5 py-2.5 rounded-full bg-white border border-blush text-xs font-semibold text-espresso"
            >
              Previous
            </Link>
          )}
          <span className="text-xs text-cocoa/75 px-3">
            Page <strong className="text-espresso">{page}</strong> of{" "}
            <strong className="text-espresso">{data.totalPages}</strong>
          </span>
          {page < data.totalPages && (
            <Link
              href={`/search?q=${encodeURIComponent(q)}&page=${page + 1}`}
              className="px-5 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
