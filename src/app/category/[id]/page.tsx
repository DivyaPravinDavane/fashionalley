import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Instagram, Facebook, Youtube } from "lucide-react";
import { getCategoryPageData } from "@/lib/catalog";
import { DbProductCard } from "@/components/DbProductCard";
import { CategoryControls } from "@/components/CategoryControls";
import { OcImage } from "@/components/OcImage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { sort?: string; page?: string; min?: string; max?: string };
}) {
  const categoryId = Number(params.id);
  if (!Number.isFinite(categoryId) || categoryId <= 0) {
    notFound();
  }

  const sort = searchParams.sort || "latest";
  const page = Math.max(1, Number(searchParams.page || 1));
  const rawMin = Number(searchParams.min);
  const rawMax = Number(searchParams.max);
  const minPrice = Number.isFinite(rawMin) && rawMin > 0 ? rawMin : undefined;
  const maxPrice = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : undefined;

  const data = await getCategoryPageData(categoryId, {
    sort,
    page,
    limit: 24,
    minPrice,
    maxPrice,
  });

  if (!data) {
    notFound();
  }

  const { category, parentCategory, subcategories, products, pagination } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-12">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-cocoa/65 mb-6 flex-wrap">
        <Link href="/" className="hover:text-espresso">
          Home
        </Link>
        {parentCategory && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link
              href={`/category/${parentCategory.categoryId}`}
              className="hover:text-espresso"
            >
              {parentCategory.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-espresso font-semibold">{category.name}</span>
      </nav>

      <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
        <h1 className="font-serif text-2xl sm:text-3xl text-espresso">
          {category.name}
        </h1>
        <div className="flex items-center gap-2">
          <a
            href="https://www.instagram.com/fashion_alley14/"
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
            className="w-9 h-9 rounded-full bg-white/90 border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
          >
            <Instagram className="w-4 h-4" />
          </a>
          <a
            href="https://www.facebook.com/FashionAlleyAccessories"
            target="_blank"
            rel="noreferrer"
            aria-label="Facebook"
            className="w-9 h-9 rounded-full bg-white/90 border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
          >
            <Facebook className="w-4 h-4" />
          </a>
          <a
            href="https://fashionalley.co.in/#"
            target="_blank"
            rel="noreferrer"
            aria-label="YouTube"
            className="w-9 h-9 rounded-full bg-white/90 border border-blush/70 flex items-center justify-center text-espresso hover:bg-espresso hover:text-ivory transition-colors shadow-xs"
          >
            <Youtube className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* SubCategory Grid (shown when opened category has subcategories) */}
      {subcategories.length > 0 && (
        <section className="mb-10">
          <h2 className="font-serif italic text-2xl text-espresso mb-4">
            SubCategories in {category.name}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {subcategories.map((sub) => (
              <Link
                key={sub.categoryId}
                href={`/category/${sub.categoryId}`}
                className="group rounded-2xl bg-white/85 p-2.5 border border-blush/45 shadow-xs hover:shadow-soft transition-all text-center"
              >
                <div className="aspect-square rounded-xl overflow-hidden bg-blush-soft mb-2">
                  <OcImage
                    src={sub.image}
                    alt={sub.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <span className="block text-xs font-semibold text-espresso line-clamp-1 group-hover:underline">
                  {sub.name}
                </span>
                <span className="text-[10.5px] text-cocoa/60">
                  {sub.productCount} items
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Sort & Count Bar */}
      <CategoryControls
        categoryId={categoryId}
        sort={sort}
        minPrice={minPrice}
        maxPrice={maxPrice}
        totalProducts={pagination.totalProducts}
      />

      {/* Product Grid */}
      {products.length === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-white/75 border border-blush/50">
          <p className="font-serif text-2xl text-espresso mb-2">
            No products in this category yet
          </p>
          <Link
            href="/search"
            className="inline-block mt-3 px-6 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold"
          >
            Browse All Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {products.map((product, idx) => (
            <DbProductCard key={product.productId} product={product} index={idx} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (() => {
        const buildPageHref = (targetPage: number) => {
          const p = new URLSearchParams({ sort, page: String(targetPage) });
          if (minPrice) p.set("min", String(minPrice));
          if (maxPrice) p.set("max", String(maxPrice));
          return `/category/${categoryId}?${p.toString()}`;
        };
        return (
          <div className="mt-10 flex items-center justify-center gap-3">
            {page > 1 && (
              <Link
                href={buildPageHref(page - 1)}
                className="px-5 py-2.5 rounded-full bg-white border border-blush text-xs font-semibold text-espresso hover:bg-blush-soft"
              >
                Previous
              </Link>
            )}
            <span className="text-xs text-cocoa/75 px-3">
              Page <strong className="text-espresso">{page}</strong> of{" "}
              <strong className="text-espresso">{pagination.totalPages}</strong>
            </span>
            {page < pagination.totalPages && (
              <Link
                href={buildPageHref(page + 1)}
                className="px-5 py-2.5 rounded-full bg-espresso text-ivory text-xs font-semibold hover:bg-cocoa"
              >
                Next
              </Link>
            )}
          </div>
        );
      })()}
    </div>
  );
}
