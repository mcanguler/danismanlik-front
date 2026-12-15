import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return {
    ...(await buildMetadata({ title: "Kayıt Ol", path: "/register" })),
    robots: { index: false },
  };
}

export default function RegisterLayout({ children }) {
  return children;
}
