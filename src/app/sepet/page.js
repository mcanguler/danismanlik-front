import { CartPage } from "@/components/products/cart-page";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  // P16-B03: kişiye özel sepet sayfası arama motorlarına kapalı; açıklama
  // genel site metni yerine sayfaya özgü.
  return {
    ...(await buildMetadata({
      title: "Sepetim",
      description: "Sepetinizdeki ürünleri gözden geçirin ve siparişinizi tamamlayın.",
    })),
    robots: { index: false, follow: true },
  };
}

export default function CartRoute() {
  return <CartPage />;
}
