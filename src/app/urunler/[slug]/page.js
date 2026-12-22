import { cache } from "react";
import { notFound } from "next/navigation";
import { ProductStoreDetail } from "@/components/products/product-store-detail";
import {
  fetchPublicProduct,
  fetchPublicProducts,
} from "@/lib/products";
import { buildMetadata } from "@/lib/seo";

// generateMetadata ve sayfa aynı isteği paylaşır (istek başına tek fetch).
// Detay uç noktası slug veya id kabul eder; böylece listede gizli
// (show_in_listing=false) ürünler de kendi adresiyle açılır.
const loadProductPage = cache(async (slug) => {
  const [product, products] = await Promise.all([
    fetchPublicProduct(encodeURIComponent(String(slug ?? ""))).catch(() => null),
    fetchPublicProducts().catch(() => []),
  ]);
  if (!product) return null;
  return { product, products };
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const data = await loadProductPage(slug);
  const product = data?.product;
  if (!product) {
    return buildMetadata({ title: "Ürün Detayı", path: `/urunler/${slug}` });
  }
  return buildMetadata({
    title: product.seo_title || product.title,
    description:
      product.seo_description ||
      product.short_description ||
      product.description ||
      undefined,
    image: product.thumbnail || undefined,
    path: `/urunler/${product.slug || product.id}`,
  });
}

export default async function ProductStoreDetailRoute({ params, searchParams }) {
  const { slug } = await params;
  const { varyasyon } = (await searchParams) ?? {};
  const data = await loadProductPage(slug);
  if (!data) notFound();

  return (
    <ProductStoreDetail
      initialProduct={data.product}
      initialProducts={data.products}
      initialVariationId={typeof varyasyon === "string" ? varyasyon : null}
      slug={slug}
    />
  );
}
