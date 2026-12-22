/**
 * Ayar anahtarlarının yönetim ekranındaki okunur adları (P13-B04, P13-B05).
 *
 * Ayarlar herkese açık GET /v1/settings ucundan okunur. Burada yalnız
 * ekranda gösterilecek etiket, grup ve "silinirse ne olur" bilgisi var;
 * değerlerin kendisi backend'de durur.
 */

const PAGE_LABELS = {
  site: "Site geneli",
  home: "Ana sayfa",
  products: "Ürünler",
  courses: "Eğitimler",
  services: "Hizmetler",
  packages: "Hizmet paketleri",
  blog: "Blog",
  contact: "İletişim",
  consultants: "Danışmanlar",
  testimonials: "Danışan yorumları",
};

const SEO_FIELD_LABELS = {
  title: "sayfa başlığı",
  description: "açıklama",
  keywords: "anahtar kelimeler",
};

const KNOWN_SETTINGS = {
  "seo_default_keywords": {
    label: "Varsayılan anahtar kelimeler",
    description: "Tüm sayfaların meta keywords alanına eklenir.",
  },
  "seo_og_image": {
    label: "Paylaşım görseli (og:image)",
    description: "Sosyal medyada paylaşılan linklerde görünen görselin adresi.",
  },
  "seo_site_title": {
    label: "Site adı",
    description:
      "Her sayfa başlığının sonuna eklenir. Silinirse varsayılan marka adı kullanılır.",
  },
  "menu_header": {
    label: "Üst menü",
    description: "Sitenin üst menüsünde gösterilen menünün kısa adı (slug).",
  },
  "menu_footer-1": {
    label: "Alt menü 1",
    description: "Site altbilgisindeki ilk menünün kısa adı (slug).",
  },
  "menu_footer-2": {
    label: "Alt menü 2",
    description: "Site altbilgisindeki ikinci menünün kısa adı (slug).",
  },
  "menu_homepage": {
    label: "Ana sayfa menüsü",
    description: "Ana sayfada gösterilen menünün kısa adı (slug).",
  },
  "kvkk-modal-page": {
    label: "KVKK metni sayfası",
    description:
      "KVKK penceresinde gösterilen sayfanın adresi. Silinirse ziyaretçiye metin gösterilemez.",
  },
  "contact.phone": {
    label: "Telefon",
    description: "Sitede ve WhatsApp bağlantısında kullanılan telefon numarası.",
  },
  "contact.email": {
    label: "E-posta",
    description: "Sitede gösterilen iletişim e-posta adresi.",
  },
  "contact.working_hours": {
    label: "Çalışma saatleri",
    description: "Örn: 09:30 - 18:30",
  },
  "contact.instagram_url": {
    label: "Instagram adresi",
    description: "Tam adres, örn: https://instagram.com/kullaniciadi",
  },
  "contact.instagram_username": {
    label: "Instagram kullanıcı adı",
    description: "Adres girilmemişse bu kullanıcı adından bağlantı oluşturulur.",
  },
  "appointment_meeting_url": {
    label: "Genel görüşme bağlantısı",
    description:
      "Onaylanan randevu bildirimlerinde gönderilir. Herkese açık ayarlarda yer almaz.",
  },
};

/** Ekranda "eksik" olarak önerilen, sitenin okuduğu iletişim anahtarları. */
export const SUGGESTED_SETTING_KEYS = [
  "contact.phone",
  "contact.email",
  "contact.working_hours",
  "contact.instagram_url",
  "contact.instagram_username",
];

export const SETTING_GROUP_ORDER = ["SEO", "Menüler", "İletişim", "KVKK", "Randevu", "Diğer"];

export function settingGroupOf(key) {
  const value = String(key ?? "");
  if (value.startsWith("seo_")) return "SEO";
  if (value.startsWith("menu_")) return "Menüler";
  if (value.startsWith("contact.")) return "İletişim";
  if (value.startsWith("kvkk")) return "KVKK";
  if (value.startsWith("appointment_")) return "Randevu";
  return "Diğer";
}

function seoInfo(key) {
  const match = /^seo_([a-z]+)_(title|description|keywords)$/.exec(key);
  if (!match || !PAGE_LABELS[match[1]]) return null;
  const page = PAGE_LABELS[match[1]];
  const field = SEO_FIELD_LABELS[match[2]];
  return {
    label: `${page} ${field}`,
    description:
      "Boş bırakılır ya da silinirse sayfanın yerleşik varsayılan metni kullanılır.",
  };
}

/**
 * Bilinen bir anahtar için { label, description, used } döner.
 * Bilinmeyen anahtarlarda null.
 */
export function settingInfo(key) {
  const value = String(key ?? "");
  const info = KNOWN_SETTINGS[value] ?? seoInfo(value);
  if (!info) return null;
  return { ...info, used: true };
}
