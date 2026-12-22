import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { PublicPageView } from "@/components/marketing/public-page-view";
import { fetchPublicPage } from "@/lib/pages";


function stripHtml(html) {
  return String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadPage(slug) {
  try {
    return await fetchPublicPage(slug);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = await loadPage(slug);

  if (!page) {
    return buildMetadata({ title: "Sayfa Bulunamadı" });
  }

  const fallbackDescription = stripHtml(page.content).slice(0, 160);

  return buildMetadata({
    title: page.seo_title || page.title,
    description:
      page.seo_description ||
      fallbackDescription ||
      `${page.title} sayfası.`,
    path: `/${page.slug || slug}`,
  });
}

export default async function CmsPageRoute({ params }) {
  const { slug } = await params;

  const page = await loadPage(slug);

  if (!page) {
    notFound();
  }

  return <PublicPageView initialPage={page} slug={slug} />;
}
