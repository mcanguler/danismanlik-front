import { Suspense } from "react";
import { LoaderCircle } from "lucide-react";
import {
  BlogListPage,
  BlogPageShell,
} from "@/components/marketing/blog-list-page";
import { buildMetadata, getSeoSettings } from "@/lib/seo";

export async function generateMetadata() {
  const seo = await getSeoSettings();
  return buildMetadata({
    title: seo.blogTitle || "Blog",
    description:
      seo.blogDescription ||
      "Kişisel gelişim, ilişki danışmanlığı ve dönüşüm yolculuğu üzerine yazılar.",
    path: "/blog",
  });
}

// P14-B09: kabuk (header/main/footer) Suspense dışında; yükleme sırasında
// yedek içerik ile asıl içerik ikinci bir kabuk üretmez.
export default function BlogPageRoute() {
  return (
    <BlogPageShell>
      <Suspense
        fallback={
          <div className="flex justify-center py-24">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <BlogListPage />
      </Suspense>
    </BlogPageShell>
  );
}
