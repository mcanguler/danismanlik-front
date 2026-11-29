"use client";

import {
  CalendarDays,
  GraduationCap,
  Package,
  ShoppingBag,
} from "lucide-react";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/orders";
import { cn } from "@/lib/utils";

// Müşteri portalı sipariş ekranlarının ortak parçaları.

export const CUSTOMER_ITEM_TYPE_LABELS = {
  APPOINTMENT: "Seans",
  SERVICE_PACKAGE: "Seans Paketi",
  PRODUCT: "Ürün",
  COURSE: "Eğitim",
  EDUCATION: "Eğitim",
};

export const ITEM_TYPE_ICONS = {
  APPOINTMENT: CalendarDays,
  SERVICE_PACKAGE: Package,
  PRODUCT: ShoppingBag,
  COURSE: GraduationCap,
  EDUCATION: GraduationCap,
};

const STATUS_STYLES = {
  [ORDER_STATUSES.PENDING]: "bg-amber-500/10 text-amber-700 ring-amber-500/20",
  [ORDER_STATUSES.PAID]: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20",
  [ORDER_STATUSES.FAILED]: "bg-destructive/10 text-destructive ring-destructive/20",
  [ORDER_STATUSES.CANCELLED]: "bg-surface-container-high text-on-surface-variant ring-border-delicate",
  [ORDER_STATUSES.REFUNDED]: "bg-blue-500/10 text-blue-700 ring-blue-500/20",
};

const STATUS_DOTS = {
  [ORDER_STATUSES.PENDING]: "bg-amber-500",
  [ORDER_STATUSES.PAID]: "bg-emerald-500",
  [ORDER_STATUSES.FAILED]: "bg-destructive",
  [ORDER_STATUSES.CANCELLED]: "bg-on-surface-variant",
  [ORDER_STATUSES.REFUNDED]: "bg-blue-500",
};

export const ORDER_STATUS_MESSAGES = {
  [ORDER_STATUSES.PENDING]:
    "Siparişiniz oluşturuldu, ödemenizi tamamlamanız bekleniyor.",
  [ORDER_STATUSES.PAID]:
    "Ödemeniz alındı. Satın aldıklarınız hesabınıza tanımlandı.",
  [ORDER_STATUSES.FAILED]:
    "Ödeme tamamlanamadı. Tekrar deneyebilir veya bizimle iletişime geçebilirsiniz.",
  [ORDER_STATUSES.CANCELLED]: "Bu sipariş iptal edildi.",
  [ORDER_STATUSES.REFUNDED]: "Bu siparişin ücreti iade edildi.",
};

export function OrderStatusPill({ status, className }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-label-sm text-label-sm font-semibold ring-1 ring-inset",
        STATUS_STYLES[status] ?? STATUS_STYLES[ORDER_STATUSES.CANCELLED],
        className
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          STATUS_DOTS[status] ?? STATUS_DOTS[ORDER_STATUSES.CANCELLED]
        )}
      />
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function ItemTypeIcon({ type, className }) {
  const Icon = ITEM_TYPE_ICONS[type] ?? ShoppingBag;
  return (
    <span
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-xl bg-blush-surface text-primary",
        className
      )}
    >
      <Icon className="size-5 text-accent-gold" />
    </span>
  );
}

/** "Ürün A, Ürün B +2" biçiminde kısa kalem özeti. */
export function orderItemsSummary(order, visible = 2) {
  const names = (order?.items ?? []).map((item) => item.name).filter(Boolean);
  if (names.length === 0) return "Sipariş";
  const head = names.slice(0, visible).join(", ");
  const rest = names.length - visible;
  return rest > 0 ? `${head} +${rest}` : head;
}

/** Siparişin baskın kalem tipi (ikon için). */
export function primaryItemType(order) {
  return order?.items?.[0]?.itemType ?? "PRODUCT";
}
