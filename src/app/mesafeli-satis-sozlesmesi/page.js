import { notFound } from "next/navigation";
import { getSeoSettings } from "@/lib/seo";
import { PublicPageView } from "@/components/marketing/public-page-view";
import { api } from "@/lib/api";
import { markdownToHtml } from "@/lib/markdown";
import { fetchPublicPage } from "@/lib/pages";

const CMS_SLUG = "mesafeli-satis-sozlesmesi";

// Footer'daki "Mesafeli Satış Sözleşmesi" bağlantısı. Metin, checkout'ta
// onaylanan ve siparişe kaydedilen Sözleşmeler modülündeki aktif şablondan
// gelir. Aktif şablon yoksa eski CMS sayfasına geri düşer.
async function loadContractPage() {
  try {
    const payload = await api.distanceSalesContract(null);
    const data = payload?.data;
    if (data?.content) {
      // Metin kendi "# Başlık" satırıyla başlıyorsa sayfa başlığıyla
      // tekrarlanmaması için ilk h1'i çıkar.
      const html = markdownToHtml(data.content).replace(/^\s*<h1>.*?<\/h1>\s*/, "");
      return {
        title: data.title || "Mesafeli Satış Sözleşmesi",
        content: html,
        updated_at: data.updated_at ?? null,
        description: data.content.replace(/[#*_>-]/g, " ").replace(/\s+/g, " ").trim(),
      };
    }
  } catch {
    // 404 (aktif şablon yok) veya ağ hatası: CMS sayfasına düş.
  }

  try {
    const page = await fetchPublicPage(CMS_SLUG);
    return {
      ...page,
      description:
        page.seo_description ||
        String(page.content ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
    };
  } catch {
    return null;
  }
}

export async function generateMetadata() {
  const SITE_TITLE = (await getSeoSettings()).siteTitle;
  const page = await loadContractPage();
  if (!page) return { title: `Sayfa Bulunamadı | ${SITE_TITLE}` };
  return {
    title: `${page.title} | ${SITE_TITLE}`,
    description: page.description.slice(0, 160) || `${page.title} sayfası.`,
  };
}

export default async function DistanceSalesContractPage() {
  const page = await loadContractPage();
  if (!page) notFound();

  const { description: _description, ...initialPage } = page;
  return <PublicPageView initialPage={initialPage} slug={CMS_SLUG} />;
}
