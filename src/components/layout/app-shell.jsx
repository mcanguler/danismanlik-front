"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink, LoaderCircle, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {ROLE_LABELS, roleHomePath, ROLES} from "@/lib/auth";
import { getBottomNav, getNav } from "@/lib/nav";
import {marketingNavLinks, portalNavLinks} from "@/lib/marketing-nav";
import { useAuth, useLogout } from "@/lib/auth-hooks";
import { needsApproval, useAppointmentsQuery } from "@/lib/appointments";
import { useSettingsQuery } from "@/lib/settings";
import { FALLBACK_SITE_NAME, SEO_SETTING_KEYS } from "@/lib/seo-keys";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { BottomNav, NavList } from "@/components/layout/nav-list";

export function AppShell({ children }) {
  const { user } = useAuth();
  const logout = useLogout();
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);

  const role = user?.role;
  const isPortal = role === ROLES.CUSTOMER;
  const navItems = getNav(role);
  const bottomItems = getBottomNav(role);
  const navVariant = isPortal ? "portal" : "default";

  // P05-B08: Danışman menüsünde onay bekleyen randevu rozeti. Pano ile aynı
  // sorgu anahtarı kullanılır (ek istek yok).
  const isConsultant = role === ROLES.CONSULTANT;
  const appointmentsQuery = useAppointmentsQuery({}, { enabled: isConsultant });
  const pendingAppointments = isConsultant
    ? (appointmentsQuery.data ?? []).filter(needsApproval).length
    : 0;
  const navBadges = { pendingAppointments };

  const settingsQuery = useSettingsQuery();
  const siteName =
    String(settingsQuery.data?.[SEO_SETTING_KEYS.siteTitle] ?? "").trim() ||
    FALLBACK_SITE_NAME;

  // Sekme başlığı: aktif menü öğesi + rol bölümü + site adı
  // ("Kuponlar · Yönetim | Sümeyra Aydın Akademi & Danışmanlık")
  // Site adı ayarlardan okunur (document.title'dan türetilmez); Next.js istemci
  // gezinmesinde layout metadata'sını ("Panel | ...") sonradan yazdığı için
  // <title> değişimi izlenip sayfa başlığı yeniden uygulanır.
  useEffect(() => {
    const flat = [];
    const walk = (items) =>
      items?.forEach((item) => {
        if (item.href) flat.push(item);
        walk(item.children ?? item.items);
      });
    walk(navItems);
    const active = flat
      .filter(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
      )
      .sort((a, b) => b.href.length - a.href.length)[0];
    const section = role === ROLES.ADMIN ? "Yönetim" : role ? ROLE_LABELS[role] : null;
    const page =
      active && active.href !== roleHomePath(role) ? active.label : "Panel";
    const desired = [
      [page, section].filter(Boolean).join(" · "),
      siteName !== page ? siteName : null,
    ]
      .filter(Boolean)
      .join(" | ");

    const apply = () => {
      // P11-B07: panelden site sayfasına (ör. /hizmetler) geçerken Next yeni
      // başlığı yazar; gözlemci kapanmadan önce eski başlığı geri yazmasın.
      if (window.location.pathname !== pathname) return;
      if (document.title !== desired) document.title = desired;
    };
    apply();

    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [pathname, navItems, role, siteName]);

  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    const focusables = () =>
      Array.from(
        drawer?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    // Açılınca odağı çekmecedeki ilk öğeye (Menüyü kapat) taşı
    (focusables()[0] ?? drawer)?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }
      // Odak tuzağı: Tab/Shift+Tab çekmece dışına çıkmaz
      // Sıra tarayıcıya bırakılmaz: Safari/WebKit varsayılan olarak bağlantıları
      // Tab sırasına almadığı için "son öğe" hiç odaklanmaz ve odak dışarı kaçardı.
      if (event.key !== "Tab") return;
      event.preventDefault();
      const items = focusables();
      if (items.length === 0) return;
      const index = items.indexOf(document.activeElement);
      const next = event.shiftKey
        ? items[index <= 0 ? items.length - 1 : index - 1]
        : items[index === -1 || index === items.length - 1 ? 0 : index + 1];
      next.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    const opener = menuButtonRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
      // Kapanınca odak menüyü açan düğmeye döner
      opener?.focus();
    };
  }, [drawerOpen]);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => router.replace("/login"),
    });
  };

  if (isPortal) {
    return (
      <div className="theme-velvet bg-canvas-cream flex min-h-dvh flex-col">
        <SiteHeader
          accountHref="/dashboard/customer"
          accountName={user?.name}
          links={marketingNavLinks(pathname)}
          onAccountLogout={handleLogout}
        />
        <main className="w-full flex-1 pt-28">
          <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col">
            {children}
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "min-h-dvh lg:pl-64",
        isPortal && "theme-velvet bg-canvas-cream"
      )}
    >
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden w-64 flex-col lg:flex",
          isPortal
            ? "border-r border-border-delicate bg-canvas-pure"
            : "border-r bg-card"
        )}
      >
        {isPortal ? (
          <div className="flex flex-col gap-3 border-b border-border-delicate px-4 py-5">
            <Link className="flex items-center gap-2.5" href={roleHomePath(role)}>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-container font-serif text-sm font-semibold text-on-primary">
                SA
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-title-md text-title-md text-primary">
                  Sümeyra Aydın
                </span>
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-accent-gold">
                  Danışan Portalı
                </span>
              </span>
            </Link>
            <div className="flex items-center gap-3 rounded-xl bg-blush-surface px-3 py-3">
              <span className="size-2 shrink-0 animate-pulse rounded-full bg-accent-gold" />
              <span className="font-body-sm text-body-sm font-medium text-secondary">
                Kişisel Gelişim &amp; Terapi Odası
              </span>
            </div>
          </div>
        ) : (
          <div className="flex h-14 items-center border-b px-5 md:h-16">
            <Link
              href={roleHomePath(role)}
              className="truncate text-base font-semibold tracking-tight"
              title={`${siteName} · Panel`}
            >
              {siteName}
            </Link>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-3">
          <NavList badges={navBadges} items={navItems} variant={navVariant} />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header
          className={cn(
            "sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 backdrop-blur md:h-16",
            isPortal
              ? "border-border-delicate bg-canvas-pure/90"
              : "border-b bg-background/80"
          )}
        >
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-10 w-10 lg:hidden", isPortal && "text-primary")}
            ref={menuButtonRef}
            onClick={() => setDrawerOpen(true)}
            aria-label="Menüyü aç"
            aria-expanded={drawerOpen}
            aria-haspopup="dialog"
          >
            <Menu className="size-5" />
          </Button>
          <Link
            href={roleHomePath(role)}
            className="min-w-0 truncate text-base font-semibold tracking-tight lg:hidden"
            title={`${siteName} · Panel`}
          >
            {siteName}
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-3">
            {/* Mobilde kim olarak oturum açıldığını gösteren baş harf rozeti */}
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold md:hidden",
                isPortal
                  ? "bg-blush-surface text-primary"
                  : "bg-secondary text-secondary-foreground"
              )}
              role="img"
              aria-label={`${user?.name ?? ""} · ${ROLE_LABELS[role] ?? role ?? ""}`}
              title={`${user?.name ?? ""} · ${ROLE_LABELS[role] ?? role ?? ""}`}
            >
              {(user?.name ?? "?").trim().charAt(0).toLocaleUpperCase("tr")}
            </span>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Siteyi görüntüle (yeni sekmede açılır)"
              title="Siteyi görüntüle (yeni sekmede açılır)"
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors md:h-8",
                isPortal
                  ? "text-primary hover:bg-blush-surface"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Siteyi görüntüle</span>
            </a>
            <div className="hidden items-center gap-2 md:flex">
              <p className="text-sm font-medium">{user?.name}</p>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs",
                  isPortal
                    ? "bg-blush-surface text-primary"
                    : "bg-secondary text-secondary-foreground"
                )}
              >
                {ROLE_LABELS[role] ?? role}
              </span>
            </div>
            <Button
              variant={isPortal ? "outline" : "outline"}
              size="sm"
              onClick={handleLogout}
              disabled={logout.isPending}
              aria-label={logout.isPending ? "Çıkış yapılıyor" : "Çıkış Yap"}
              title="Çıkış Yap"
              className={cn("h-11 min-w-11 sm:h-10 md:h-8 md:min-w-0", isPortal && "border-border-delicate text-primary hover:bg-blush-surface")}
            >
              {logout.isPending ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="size-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline" aria-hidden="true">
                {logout.isPending ? "Çıkış yapılıyor..." : "Çıkış Yap"}
              </span>
            </Button>
          </div>
        </header>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setDrawerOpen(false)}
            />
            <div
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Ana menü"
              tabIndex={-1}
              className={cn(
                "absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col shadow-xl outline-none",
                isPortal ? "bg-canvas-pure" : "bg-background"
              )}
            >
              <div
                className={cn(
                  "flex h-14 items-center justify-between border-b px-4",
                  isPortal && "border-border-delicate"
                )}
              >
                <span className="min-w-0 truncate text-base font-semibold tracking-tight">
                  {siteName}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Menüyü kapat"
                >
                  <X className="size-5" />
                </Button>
              </div>
              <div
                className={cn(
                  "flex items-center gap-2 border-b px-4 py-3",
                  isPortal && "border-border-delicate"
                )}
              >
                <p className="min-w-0 flex-1 truncate text-sm font-medium">
                  {user?.name}
                </p>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs",
                    isPortal
                      ? "bg-blush-surface text-primary"
                      : "bg-secondary text-secondary-foreground"
                  )}
                >
                  {ROLE_LABELS[role] ?? role}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-3">
                <NavList
                  badges={navBadges}
                  items={navItems}
                  onNavigate={() => setDrawerOpen(false)}
                  variant={navVariant}
                />
              </div>
            </div>
          </div>
        )}

        <main className="flex flex-1 flex-col pb-16 md:pb-0">
          <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col">
            {children}
          </div>
        </main>
      </div>

      <BottomNav
        allItems={navItems}
        badges={navBadges}
        items={bottomItems}
        variant={navVariant}
      />
    </div>
  );
}
