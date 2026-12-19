import { EnrollmentConfirmation } from "@/components/education/enrollment-confirmation";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ title: "Kayıt Onayı" });
}

export default async function EducationEnrollmentConfirmationRoute({
  params,
}) {
  const { orderId } = await params;
  return <EnrollmentConfirmation orderId={orderId} />;
}
