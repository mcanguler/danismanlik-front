"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

function matches(pathname, href) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Menüdeki tüm bağlantılar arasından yola en uzun eşleşen tek href'i döner.
 * Böylece "/dashboard/admin" (Dashboard), alt sayfalarda alt öğeyle birlikte aktif görünmez.
 */
function findActiveHref(pathname, items) {
  let best = null;
  const walk = (list) => {
    for (const item of list ?? []) {
      if (item.children) walk(item.children);
      if (item.href && matches(pathname, item.href) && (!best || item.href.length > best.length)) {
        best = item.href;
      }
    }
  };
  walk(items);
  return best;
}

function badgeCountOf(item, badges) {
  if (!item.badge || !badges) return 0;
  const count = Number(badges[item.badge] ?? 0);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function badgeText(count) {
  return count > 99 ? "99+" : String(count);
}

// P05-B08: "Randevular, onay bekleyen 3 randevu"
function badgeAriaLabel(item, count) {
  return count > 0 ? `${item.label}, onay bekleyen ${count} randevu` : undefined;
}

function NavBadge({ count, className }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold leading-none text-white",
        className
      )}
      data-testid="menu-rozet"
    >
      {badgeText(count)}
    </span>
  );
}

function NavLink({ item, active, onNavigate, variant = "default", compact = false, badges }) {
  const isPortal = variant === "portal";
  const Icon = item.icon;
  const badgeCount = badgeCountOf(item, badges);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={badgeAriaLabel(item, badgeCount)}
      title={item.label}
      className={cn(
        "flex items-center transition-colors",
        compact
          ? "h-9 gap-2.5 rounded-md px-2.5 text-[13px] font-medium"
          : isPortal
            ? "gap-3 rounded-xl px-3.5 py-3"
            : "h-10 gap-3 rounded-lg px-3 text-sm font-medium",
        isPortal
          ? active
            ? "bg-primary-container font-semibold text-on-primary shadow-sm"
            : "text-on-surface-variant hover:bg-blush-surface hover:text-primary"
          : active
            ? "bg-muted text-foreground"
            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
      )}
    >
      <Icon className={cn("shrink-0", compact ? "size-3.5" : isPortal ? "size-5" : "size-4")} />
      <span className="truncate">{item.label}</span>
      <NavBadge className="ml-auto" count={badgeCount} />
    </Link>
  );
}

function NavGroup({ item, onNavigate, pathname, activeHref, badges }) {
  const activeInGroup = item.children.some((child) => child.href === activeHref);
  const [toggle, setToggle] = useState({ path: pathname, open: null });
  const open = toggle.path === pathname ? (toggle.open ?? activeInGroup) : activeInGroup;

  return (
    <div className="flex flex-col gap-0.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setToggle({ path: pathname, open: !open })}
        className={cn(
          "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          activeInGroup
            ? "text-foreground"
            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        )}
      >
        <item.icon className="size-4 shrink-0" />
        {/* Uzun grup adları ("Danışmanlar & Hizmetler") kesilmek yerine alt satıra geçer */}
        <span className="min-w-0 text-left leading-tight">{item.label}</span>
        <ChevronDown
          className={cn(
            "ml-auto size-4 shrink-0 transition-transform",
            !open && "-rotate-90"
          )}
        />
      </button>
      {open && (
        <div className="ml-[26px] flex flex-col gap-0.5 border-l border-border/70 pl-2">
          {item.children.map((child) => (
            <NavLink
              compact
              active={child.href === activeHref}
              badges={badges}
              item={child}
              key={child.href}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function NavList({ items, onNavigate, variant = "default", badges }) {
  const pathname = usePathname();
  const isPortal = variant === "portal";
  const activeHref = findActiveHref(pathname, items);

  return (
    <nav className={cn("flex flex-col", isPortal ? "gap-1.5" : "gap-1")}>
      {items.map((item) =>
        item.children ? (
          <NavGroup
            activeHref={activeHref}
            badges={badges}
            item={item}
            key={item.label}
            onNavigate={onNavigate}
            pathname={pathname}
          />
        ) : (
          <NavLink
            active={item.href === activeHref}
            badges={badges}
            item={item}
            key={item.href}
            onNavigate={onNavigate}
            variant={variant}
          />
        )
      )}
    </nav>
  );
}

export function BottomNav({ items, allItems, variant = "default", badges }) {
  const pathname = usePathname();
  const isPortal = variant === "portal";
  // Aktif öğe tüm menüye göre bulunur: alt barda olmayan bir sayfadayken
  // (ör. Siparişler) "Dashboard" yalnızca önek eşleştiği için aktif görünmez.
  const activeHref = findActiveHref(pathname, allItems ?? items);

  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden",
        isPortal
          ? "border-border-delicate bg-canvas-pure/95"
          : "border-t bg-background/95"
      )}
    >
      <div className="flex h-16 items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.href === activeHref;
          const badgeCount = badgeCountOf(item, badges);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={badgeAriaLabel(item, badgeCount) ?? item.label}
              title={item.label}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                isPortal
                  ? active
                    ? "text-primary-container"
                    : "text-on-surface-variant"
                  : active
                    ? "text-primary"
                    : "text-muted-foreground"
              )}
            >
              <span className="relative">
                <Icon className="size-5 shrink-0" />
                <NavBadge
                  className="absolute -right-3 -top-2 h-4 min-w-4 px-1 text-[10px]"
                  count={badgeCount}
                />
              </span>
              <span className="max-w-full truncate px-1" aria-hidden="true">
                {item.shortLabel ?? item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
