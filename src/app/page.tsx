import {
  getCategoriesTree,
  getLatestProducts,
  getPopularProducts,
} from "@/lib/catalog";
import { HomeHeroClient } from "@/components/HomeHeroClient";
import { HomeSectionsClient } from "@/components/HomeSectionsClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, latestProducts, popularProducts] = await Promise.all([
    getCategoriesTree().catch(() => []),
    getLatestProducts(8).catch(() => []),
    getPopularProducts(10).catch(() => []),
  ]);

  const subcategories = categories.flatMap((c) => c.subcategories || []);

  return (
    <div className="w-full">
      <HomeHeroClient featuredProducts={popularProducts.slice(0, 6)} />
      <HomeSectionsClient
        categories={categories}
        subcategories={subcategories}
        popularProducts={popularProducts}
        latestProducts={latestProducts}
      />
    </div>
  );
}
