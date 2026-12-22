import Image from "next/image";
import {
  Phone,
  ChevronRight,
  FileText,
  Gavel,
  Camera,
  Mail,
  MessageCircle,
  Podcast,
  RotateCcw,
  Clock,
  ShieldCheck,
  CirclePlay,
} from "lucide-react";
import { MENU_SETTING_SOURCES, useSettingMenuItems } from "@/lib/menus";
import { resolveMenuItemHref } from "@/lib/menu-link-sources";
import { useSettingsQuery } from "@/lib/settings";
import { useContactInfo } from "@/lib/contact";
import { CookieConsent } from "@/components/marketing/cookie-consent";
import { WhatsAppButton } from "@/components/marketing/whatsapp-button";

const LOGO_URL =
  "https://lh3.googleusercontent.com/aida/AEtjO1WmgOiNUjaiKAyx9E7v0c1TiacEOf9Ez9UIoiWtd_wu5jvZxJQkt8tgqP_1af1X7-Dq0EwBfRcJN1dVN4feUAM4OLHX21QPzTrembPsErT974fcokn2vtB79K9-ykrYd6AqJJDHa0STeq52b_josAFx-YABLqEprjUcJFEgNZ7WPTHG_XrOPUggI1lMcTBFl29nh55qk4MnTXdlVybvkd-PPE97N01i9a5AgA7WLKsp_pYadDtSCgI8oJ4";

const DEFAULT_SITE_NAME = "Sümeyra Aydın";
const DEFAULT_SITE_DESCRIPTION =
  "Bireysel dönüşüm, dişil enerji farkındalığı ve ilişkilerde kalıcı uyum üzerine bilimsel ve sezgisel rehberlik sunan seçkin gelişim akademisi.";
const DEFAULT_COPYRIGHT =
  "© 2026 Sümeyra Aydın Danışmanlık & Akademi. Tüm Hakları Saklıdır.";

const QUICK_LINKS = [
  { label: "1e1 Seanslar", href: "/hizmetler" },
  { label: "Soru Danışmanlığı", href: "/urunler/soru-danismanligi" },
  { label: "E-Kitaplar", href: "/urunler?category=e-kitaplar" },
  { label: "Online Eğitimler", href: "/egitimler" },
  { label: "Sümeyra Aydın Kimdir?", href: "/danismanlar/sumeyra-aydin" },
];

const LEGAL_LINKS = [
  {
    label: "KVKK Aydınlatma Metni",
    href: "/kvkk-aydinlatma-metni",
    icon: Gavel,
  },
  {
    label: "Mesafeli Satış Sözleşmesi",
    href: "/mesafeli-satis-sozlesmesi",
    icon: FileText,
  },
  {
    label: "Gizlilik & Çerez Politikası",
    href: "/gizlilik-cerez-politikasi",
    icon: ShieldCheck,
  },
  {
    label: "İptal ve İade Koşulları",
    href: "/iptal-ve-iade-kosullari",
    icon: RotateCcw,
  },
];

// P14-B11: yönetici menüsünde olmasa da yasal sütunda her zaman bulunur.
const REQUIRED_LEGAL_LINKS = LEGAL_LINKS.filter(
  (link) => link.href === "/mesafeli-satis-sozlesmesi"
);

function FooterMenuColumn({ title, source, fallbackLinks, requiredLinks = [] }) {
  const { items, menuName, hasItems } = useSettingMenuItems(source);

  const menuLinks = hasItems
    ? items.map((item) => ({
        label: item.title,
        href: resolveMenuItemHref(item),
        target: item.target && item.target !== "_self" ? item.target : undefined,
        icon: null,
      }))
    : fallbackLinks;
  const links = [
    ...menuLinks,
    ...requiredLinks.filter(
      (required) => !menuLinks.some((link) => link.href === required.href)
    ),
  ];

  return (
    <div className="flex flex-col">
      <h3 className="font-title-md text-title-md text-primary font-semibold mb-4 tracking-tight">
        {menuName || title}
      </h3>
      <ul className="flex flex-col gap-2.5 font-body-sm text-body-sm text-on-surface-variant">
        {links.map((link) => {
          const Icon = link.icon ?? ChevronRight;
          return (
            <li key={link.label} className="flex items-center gap-2">
              <Icon className="text-accent-gold size-4 shrink-0" />
              <a
                className="hover:text-primary-container transition-colors"
                href={link.href}
                target={link.target}
                rel={link.target === "_blank" ? "noopener noreferrer" : undefined}
              >
                {link.label}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const settingsQuery = useSettingsQuery();
  const settings = settingsQuery.data ?? {};
  const siteName = settings["site_name"] || DEFAULT_SITE_NAME;
  const siteDescription = settings["site_description"] || DEFAULT_SITE_DESCRIPTION;
  // P14-B11 / P13-B05: iletişim ve sosyal bilgiler contact.* ayarlarından.
  const contact = useContactInfo();
  const socialLinks = [
    { label: "Instagram", icon: Camera, href: contact.instagramHref },
  ].filter((link) => link.href);
  const copyright = settings["footer.copyright"] || DEFAULT_COPYRIGHT;

  return (
    <>
    <footer className="w-full bg-canvas-pure text-on-surface shadow-[0_-4px_24px_rgba(92,29,36,0.03)]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-16 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          <div className="flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <span className="font-headline-sm text-headline-sm text-primary font-semibold">
                {siteName}
              </span>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed mb-6">
              {siteDescription}
            </p>
            <div className="flex items-center gap-3">
              {/* P12-B09: adresi ayarlarda olmayan sosyal bağlantı gösterilmez (href="#" yerine). */}
              {socialLinks.map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  aria-label={label}
                  className="w-9 h-9 rounded-full bg-blush-surface text-primary-container flex items-center justify-center hover:bg-blush-hover hover:text-burgundy-light transition-colors"
                  href={href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          </div>
          <FooterMenuColumn
            fallbackLinks={QUICK_LINKS}
            source={MENU_SETTING_SOURCES["footer-1"]}
            title="Hızlı Erişim"
          />
          <FooterMenuColumn
            fallbackLinks={LEGAL_LINKS}
            requiredLinks={REQUIRED_LEGAL_LINKS}
            source={MENU_SETTING_SOURCES["footer-2"]}
            title="Kurumsal &amp; Yasal"
          />
          <div className="flex flex-col">
            <h3 className="font-title-md text-title-md text-primary font-semibold mb-4 tracking-tight">
              İletişim &amp; Destek
            </h3>
            <div className="flex flex-col gap-3 font-body-sm text-body-sm text-on-surface-variant mb-5">
              <a className="flex items-start gap-2 hover:text-primary-container transition-colors" href={`tel:${contact.phone.replace(/\s/g, "")}`}>
                <Phone className="text-primary-container size-[18px] shrink-0" />
                <span>{contact.phone}</span>
              </a>
              <a className="flex items-start gap-2 hover:text-primary-container transition-colors" href={`mailto:${contact.email}`}>
                <Mail className="text-primary-container size-[18px] shrink-0" />
                <span>{contact.email}</span>
              </a>
              <div className="flex items-start gap-2">
                <Clock className="text-primary-container size-[18px] shrink-0" />
                <span>Hafta İçi: {contact.workingHours}</span>
              </div>
            </div>
            <a
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-blush-surface text-primary-container font-label-md text-label-md hover:bg-blush-hover hover:text-burgundy-light transition-colors"
              href={contact.whatsappUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle className="size-[18px]" />
              <span>WhatsApp Destek Hattı</span>
            </a>
          </div>
        </div>
        <div className="mt-12 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-on-surface-variant font-body-sm text-body-sm">
          <p className="text-center md:text-left">{copyright}</p>
          <div className="flex items-center gap-3 font-label-sm text-label-sm text-secondary">
            <span className="px-2 py-1 rounded bg-canvas-cream">Mastercard</span>
            <span className="px-2 py-1 rounded bg-canvas-cream">Visa</span>
            <span className="px-2 py-1 rounded bg-canvas-cream">Troy</span>
            <span className="px-2 py-1 rounded bg-canvas-cream">İyziCo 256-Bit SSL</span>
          </div>
        </div>
      </div>
    </footer>
    {/* Sabit öğeler footer dışında: footer bağlantı listesine karışmasınlar. */}
    <WhatsAppButton />
    <CookieConsent />
    </>
  );
}