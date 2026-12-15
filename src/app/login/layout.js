import { buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return {
    ...(await buildMetadata({ title: "Giriş Yap", path: "/login" })),
    robots: { index: false },
  };
}

export default function LoginLayout({ children }) {
  return children;
}
