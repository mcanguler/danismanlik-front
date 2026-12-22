import { NotFoundPage } from "@/components/marketing/not-found-page";
import { buildMetadata } from "@/lib/seo";

// P14-B01: 404 yanıtında Next, notFound() çağıran sayfanın metadata'sını
// kullanmaz; kök düzenin (anasayfa) başlığı kalırdı. Hata sınırı olarak
// kullanılan bu dosyanın metadata'sı ise toplanır, başlık buradan gelir.
export async function generateMetadata() {
  return buildMetadata({
    title: "Sayfa Bulunamadı",
    description: "Aradığınız sayfa bulunamadı veya taşınmış olabilir.",
  });
}

// Kök not-found: notFound() çağrıları ve eşleşmeyen tüm adresler için
// Türkçe 404 sayfası (site başlığı ve altbilgisiyle).
export default function NotFound() {
  return <NotFoundPage />;
}
