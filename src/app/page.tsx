import {
  getCategoriesTree,
  getFeaturedModules,
  getHeroBannerSlides,
  getLatestProducts,
  getPopularProducts,
} from "@/lib/catalog";
import { HomeHeroClient } from "@/components/HomeHeroClient";
import { HomeSectionsClient } from "@/components/HomeSectionsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const [categories, newArrivals, featuredModules, popularProducts, heroBanners] =
    await Promise.all([
      getCategoriesTree().catch(() => []),
      getLatestProducts(8, { inStockOnly: true }).catch(() => []),
      getFeaturedModules([28, 424]).catch(() => []),
      getPopularProducts(10).catch(() => []),
      getHeroBannerSlides("New Site Hero").catch(() => []),
    ]);

  const subcategories = categories.flatMap((c) => c.subcategories || []);
  const heroFeatured = featuredModules.flatMap((m) => m.products).slice(0, 6);

  return (
    <div className="w-full">
      <HomeHeroClient
        featuredProducts={
          heroFeatured.length > 0 ? heroFeatured : popularProducts.slice(0, 6)
        }
        bannerSlides={heroBanners}
      />
      <HomeSectionsClient
        categories={categories}
        subcategories={subcategories}
        popularProducts={popularProducts}
        latestProducts={newArrivals}
        featuredModules={featuredModules}
      />
    </div>
  );
}
