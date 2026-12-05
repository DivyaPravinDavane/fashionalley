import { notFound } from "next/navigation";
import { getProductDetail } from "@/lib/catalog";
import { ProductViewClient } from "@/components/ProductViewClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProductPage({ params }: { params: { id: string } }) {
  const productId = Number(params.id);
  if (!Number.isFinite(productId) || productId <= 0) {
    notFound();
  }

  const data = await getProductDetail(productId);
  if (!data) {
    notFound();
  }

  return (
    <ProductViewClient
      product={data.product}
      primaryCategory={data.primaryCategory}
      relatedProducts={data.relatedProducts}
    />
  );
}
