import { PaymentCheckoutPage } from "@/components/payments/payment-checkout";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ title: "Ödeme" });
}

export default async function OrderPaymentPage({ params }) {
  const { orderId } = await params;
  return <PaymentCheckoutPage orderId={orderId} />;
}
