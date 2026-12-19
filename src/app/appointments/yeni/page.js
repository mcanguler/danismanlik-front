import { AppointmentBooking } from "@/components/appointments/appointment-booking";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ title: "Yeni Randevu" });
}

export default function NewAppointmentPage() {
  return <AppointmentBooking redirectTo="/appointments" />;
}
