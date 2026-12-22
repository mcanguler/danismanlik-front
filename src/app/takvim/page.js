import { CalendarPage } from "@/components/calendar/calendar-page";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ title: "Takvim" });
}

export default function CalendarRoute() {
  return <CalendarPage />;
}
