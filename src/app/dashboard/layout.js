import { RequireAuth } from "@/components/require-auth";
import { AppShell } from "@/components/layout/app-shell";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return {
    ...(await buildMetadata({ title: "Panel" })),
    robots: { index: false },
  };
}

export default function DashboardLayout({ children }) {
  return (
    <RequireAuth>
      <AppShell>{children}</AppShell>
    </RequireAuth>
  );
}
