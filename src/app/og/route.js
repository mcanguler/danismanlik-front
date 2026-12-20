import { ImageResponse } from "next/og";
import { FALLBACK_SITE_NAME } from "@/lib/seo-keys";

/**
 * P14-B02: Varsayılan paylaşım görseli (1200x630).
 *
 * Sayfanın kendi görseli ve "seo_og_image" ayarı yoksa og:image ve
 * twitter:image bu adrese düşer; WhatsApp ve sosyal medya önizlemesinde
 * markalı bir görsel çıkar.
 */
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#FAF8F5",
          border: "24px solid #5C1D24",
          color: "#5C1D24",
          padding: 80,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -1 }}>
          {FALLBACK_SITE_NAME}
        </div>
        <div
          style={{
            width: 160,
            height: 4,
            background: "#D4AF37",
            margin: "36px 0",
          }}
        />
        <div style={{ fontSize: 36, color: "#867273" }}>
          Bireysel dönüşüm ve ilişki danışmanlığı
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    }
  );
}
