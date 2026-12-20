import { PaymentCheckoutPage } from "@/components/payments/payment-checkout";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  // Kişiye özel sipariş sayfası: arama motorlarına kapalı (P16-B03 ile aynı).
  return { ...(await buildMetadata({ title: "Ödeme" })), robots: { index: false, follow: false } };
}

export default async function OrderPaymentPage({ params }) {
  const { orderId } = await params;
  return <PaymentCheckoutPage orderId={orderId} />;
}
