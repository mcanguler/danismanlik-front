"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarPlus,
  ChevronRight,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  ReceiptText,
  Store,
} from "lucide-react";
import { ORDER_STATUSES, useOrdersQuery } from "@/lib/orders";

const PAGE_SIZE = 10;
import { formatDateTimeTr, formatPrice } from "@/lib/format";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { cn } from "@/lib/utils";
import {
  ItemTypeIcon,
  OrderStatusPill,
  orderItemsSummary,
  primaryItemType,
} from "@/components/payments/customer-order-ui";

const FILTERS = [
  { key: "all", label: "Tümü", match: () => true },
  {
    key: "pending",
    label: "Ödeme Bekleyen",
    match: (order) => order.status === ORDER_STATUSES.PENDING,
  },
  {
    key: "paid",
    label: "Tamamlanan",
    match: (order) => order.status === ORDER_STATUSES.PAID,
  },
  {
    key: "closed",
    label: "İptal / İade",
    match: (order) =>
      [
        ORDER_STATUSES.CANCELLED,
        ORDER_STATUSES.REFUNDED,
        ORDER_STATUSES.FAILED,
      ].includes(order.status),
  },
];

function sortByDateDesc(a, b) {
  return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
}

export function MyOrders() {
  const query = useOrdersQuery();
  const orders = [...(query.data ?? [])].sort(sortByDateDesc);
  const [filter, setFilter] = useState("all");
  // P17-B08: Uzun listeler parça parça gösterilir.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const activeFilter = FILTERS.find((item) => item.key === filter) ?? FILTERS[0];
  const filteredOrders = orders.filter(activeFilter.match);
  const visibleOrders = filteredOrders.slice(0, visibleCount);
  const hiddenCount = filteredOrders.length - visibleOrders.length;
  const pendingCount = orders.filter(FILTERS[1].match).length;

  return (
    <div className="w-full flex-1 px-4 py-6 lg:px-8">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline-md text-headline-md tracking-tight text-primary">
            Siparişlerim
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Satın aldığınız ürün, seans, paket ve eğitimler.
          </p>
        </div>
        <Link
          className="inline-flex items-center gap-2 rounded-xl border border-border-delicate bg-canvas-pure px-4 py-2.5 font-label-md text-label-md font-semibold text-primary transition-colors hover:bg-blush-surface"
          href="/urunler"
        >
          <Store className="size-4" />
          Mağazaya Git
        </Link>
      </div>

      {pendingCount > 0 && filter !== "pending" && (
        <button
          className="mt-6 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 text-left transition-colors hover:bg-amber-500/10"
          onClick={() => setFilter("pending")}
          type="button"
        >
          <span className="flex items-center gap-3">
            <CreditCard className="size-5 shrink-0 text-amber-600" />
            <span className="font-body-md text-body-md text-on-surface">
              <strong className="font-semibold">{pendingCount} sipariş</strong>{" "}
              ödemenizi bekliyor.
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-amber-700" />
        </button>
      )}

      {/* Filtreler */}
      {query.isSuccess && orders.length > 0 && (
        <div
          aria-label="Sipariş durumu filtresi"
          className="mt-6 flex gap-2 overflow-x-auto pb-1"
          role="tablist"
        >
          {FILTERS.map((item) => {
            const count = orders.filter(item.match).length;
            const selected = item.key === filter;
            return (
              <button
                aria-selected={selected}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-label-md text-label-md font-semibold transition-colors",
                  selected
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
                )}
                key={item.key}
                onClick={() => {
                  setFilter(item.key);
                  setVisibleCount(PAGE_SIZE);
                }}
                role="tab"
                type="button"
              >
                {item.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px]",
                    selected ? "bg-on-primary/20" : "bg-canvas-pure"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {query.isPending && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-surface-container-lowest py-16 shadow-sm">
            <LoaderCircle className="size-5 animate-spin text-secondary" />
            <span className="font-body-md text-body-md text-on-surface-variant">
              Siparişleriniz yükleniyor...
            </span>
          </div>
        )}

        {query.isError && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest px-4 py-12 text-center shadow-sm">
            <CircleAlert className="size-6 text-destructive" />
            <p className="font-body-md text-body-md text-on-surface-variant">
              {getQueryErrorMessage(query.error)}
            </p>
            <button
              className="rounded-xl border border-border-delicate px-5 py-2.5 font-label-md text-label-md font-semibold text-primary hover:bg-blush-surface"
              onClick={() => query.refetch()}
              type="button"
            >
              Tekrar Dene
            </button>
          </div>
        )}

        {query.isSuccess && orders.length === 0 && (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-surface-container-lowest px-6 py-14 text-center shadow-sm">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-blush-surface">
              <ReceiptText className="size-7 text-accent-gold" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-title-lg text-title-lg text-primary">
                Henüz siparişiniz yok
              </p>
              <p className="font-body-md text-body-md text-on-surface-variant">
                Satın aldığınız ürün, seans ve eğitimler burada listelenir.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-label-md text-label-md font-semibold text-on-primary shadow-md hover:bg-burgundy-light"
                href="/hizmetler"
              >
                <CalendarPlus className="size-4" />
                Randevu Al
              </Link>
              <Link
                className="inline-flex items-center gap-2 rounded-xl border border-border-delicate px-5 py-2.5 font-label-md text-label-md font-semibold text-primary hover:bg-blush-surface"
                href="/urunler"
              >
                <Store className="size-4" />
                Mağaza
              </Link>
            </div>
          </div>
        )}

        {query.isSuccess && orders.length > 0 && filteredOrders.length === 0 && (
          <p className="rounded-2xl bg-surface-container-lowest px-6 py-10 text-center font-body-md text-body-md text-on-surface-variant shadow-sm">
            Bu durumda sipariş bulunmuyor.
          </p>
        )}

        {visibleOrders.map((order) => {
          const isPending = order.status === ORDER_STATUSES.PENDING;
          const itemCount = (order.items ?? []).length;
          return (
            <div
              className="group relative overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm transition-shadow hover:shadow-md"
              key={order.id}
            >
              <Link
                className="flex items-center gap-4 p-5"
                href={`/dashboard/customer/siparislerim/${order.id}`}
              >
                <ItemTypeIcon type={primaryItemType(order)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-title-md text-title-md font-medium text-primary">
                    {orderItemsSummary(order)}
                  </p>
                  <p className="mt-0.5 truncate font-body-sm text-body-sm text-on-surface-variant">
                    {formatDateTimeTr(order.createdAt)}
                    {itemCount > 1 && ` · ${itemCount} kalem`}
                    <span className="hidden sm:inline">
                      {" "}· #{order.orderNo}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="font-title-md text-title-md font-semibold text-primary">
                    {formatPrice(order.totalAmount) ?? "—"}
                  </span>
                  <OrderStatusPill status={order.status} />
                </div>
                <ChevronRight className="hidden size-5 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 sm:block" />
              </Link>
              {isPending && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-500/20 bg-amber-500/5 px-5 py-3">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Ödemenizi tamamlayarak siparişinizi onaylayın.
                  </span>
                  <Link
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-label-md text-label-md font-semibold text-on-primary hover:bg-burgundy-light"
                    href={`/odeme/${order.id}`}
                  >
                    Ödemeyi Tamamla
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              )}
            </div>
          );
        })}

        {hiddenCount > 0 && (
          <button
            className="mx-auto flex min-h-11 items-center justify-center rounded-full bg-surface-container-low px-6 font-label-md text-label-md font-semibold text-primary transition-colors hover:bg-surface-container"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            type="button"
          >
            Daha fazla göster ({hiddenCount})
          </button>
        )}
      </div>
    </div>
  );
}
