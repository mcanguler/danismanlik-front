import { cache } from "react";
import { notFound } from "next/navigation";
import { ServicePackageDetailPage } from "@/components/marketing/service-packages-page";
import { fetchPublicServicePackage } from "@/lib/service-packages";
import { buildMetadata } from "@/lib/seo";

// generateMetadata ve sayfa aynı isteği paylaşır (istek başına tek fetch).
// null: paket yok veya pasif (API 404). undefined: API'ye ulaşılamadı; sayfa
// istemcide yeniden dener ve kendi hata durumunu gösterir.
const loadPackage = cache(async (slug) => {
  try {
    return await fetchPublicServicePackage(slug);
  } catch {
    return undefined;
  }
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const servicePackage = await loadPackage(slug);
  if (servicePackage === null) {
    return buildMetadata({ title: "Paket bulunamadı", path: `/paketler/${slug}` });
  }
  if (!servicePackage) {
    return buildMetadata({ title: "Seans Paketi", path: `/paketler/${slug}` });
  }
  return buildMetadata({
    title: servicePackage.seo_title || servicePackage.name,
    description:
      servicePackage.seo_description ||
      servicePackage.short_description ||
      undefined,
    image: servicePackage.image || undefined,
    path: `/paketler/${servicePackage.slug || slug}`,
  });
}

export default async function PackageDetailPage({ params }) {
  const { slug } = await params;
  const servicePackage = await loadPackage(slug);
  if (servicePackage === null) notFound();

  return (
    <ServicePackageDetailPage
      initialPackage={servicePackage ?? undefined}
      slug={slug}
    />
  );
}
