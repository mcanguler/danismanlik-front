import { CartPage } from "@/components/products/cart-page";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ title: "Sepetim" });
}

export default function CartRoute() {
  return <CartPage />;
}
