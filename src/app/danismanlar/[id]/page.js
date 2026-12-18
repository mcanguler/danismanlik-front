import { cache } from "react";
import { notFound } from "next/navigation";
import { ConsultantDetailPage } from "@/components/marketing/consultants-page";
import {
  fetchPublicConsultant,
  fetchPublicConsultantServices,
} from "@/lib/consultants";
import { buildMetadata, getSeoSettings } from "@/lib/seo";

function excerpt(text, maxLength = 160) {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!value) return "";
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength).trimEnd()}...`;
}

// generateMetadata ve sayfa aynı isteği paylaşır (istek başına tek fetch).
// Detay ucu (`GET /v1/consultants/{slug}`) sertifika ve galeriyi de döndürür;
// liste ucu bunları yüklemediği için burada kullanılmaz.
// Dönüş: { consultant } | null (bulunamadı) | { consultant: undefined } (geçici
// hata — sayfa istemci tarafında yeniden dener, 404 verilmez).
const loadConsultantPage = cache(async (id) => {
  try {
    const consultant = await fetchPublicConsultant(id);
    if (!consultant) return null;
    const services = await fetchPublicConsultantServices(consultant.slug).catch(
      () => undefined
    );
    return { consultant, services };
  } catch {
    return { consultant: undefined, services: undefined };
  }
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [data, seo] = await Promise.all([loadConsultantPage(id), getSeoSettings()]);
  const consultant = data?.consultant;
  if (!consultant) {
    return buildMetadata({
      title: "Danışman Detayı",
      path: `/danismanlar/${id}`,
    });
  }

  const name = consultant.name || "Danışman";
  const title = consultant.title ? `${name} — ${consultant.title}` : name;
  const description =
    excerpt(consultant.biography) ||
    consultant.title ||
    seo.siteDescription ||
    undefined;

  return buildMetadata({
    title,
    description,
    image: consultant.profile_image || undefined,
    path: `/danismanlar/${consultant.slug || consultant.id}`,
  });
}

export default async function ConsultantDetailRoute({ params }) {
  const { id } = await params;
  const data = await loadConsultantPage(id);
  if (!data) notFound();

  return (
    <ConsultantDetailPage
      id={id}
      initialConsultant={data.consultant}
      initialServices={data.services}
    />
  );
}
