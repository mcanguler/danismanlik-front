"use client";

import Link from "next/link";
import {
  CircleAlert,
  Clock,
  CreditCard,
  LoaderCircle,
  Package,
  PackageCheck,
  PackageOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  PURCHASE_STATUS_BADGE_CLASSES,
  PURCHASE_STATUS_LABELS,
  packageIsUsable,
  purchaseIsLowBalance,
  useMyServicePackagesQuery,
} from "@/lib/service-packages";
import { ORDER_STATUSES, useOrdersQuery } from "@/lib/orders";
import {
  formatAmount,
  formatDateTr,
  formatDateTimeTr,
  formatPrice,
} from "@/lib/format";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { cn } from "@/lib/utils";

function StatusBadge({ status }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        PURCHASE_STATUS_BADGE_CLASSES[status] ?? "bg-muted text-muted-foreground"
      )}
    >
      {PURCHASE_STATUS_LABELS[status] ?? status}
    </span>
  );
}

function UsageSummary({ purchase }) {
  const total = purchase.totalQuantity ?? 0;
  const used = purchase.usedQuantity ?? 0;
  const remaining = purchase.remainingQuantity ?? 0;
  const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

  return (
    <div className="mt-3">
      <Progress className="h-2" value={percent} />
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
        <span>Toplam: {total}</span>
        <span>Kullanılan: {used}</span>
        <span className="font-medium text-foreground">Kalan: {remaining}</span>
      </div>
    </div>
  );
}

// Ödemesi tamamlanmamış paket siparişleri: müşteri paketi ödeme sonrası
// oluştuğu için listede görünmez; burada ödemeye dönüş yolu gösterilir.
function PendingPackageOrders({ orders }) {
  if (orders.length === 0) return null;
  return (
    <section
      aria-labelledby="pending-package-orders-title"
      className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4"
      data-testid="pending-package-orders"
    >
      <h2
        className="flex items-center gap-2 text-sm font-semibold"
        id="pending-package-orders-title"
      >
        <Clock className="size-4 text-amber-600" />
        Ödeme bekleyen paket siparişleriniz
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {orders.map((order) => {
          const names = order.items
            .filter((item) => item.itemType === "SERVICE_PACKAGE")
            .map((item) => item.name)
            .filter(Boolean)
            .join(", ");
          return (
            <li
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-sm ring-1 ring-foreground/10"
              key={order.id}
            >
              <span>
                {names || "Seans paketi"} ·{" "}
                {formatAmount(order.totalAmount, order.currency) ?? "—"} —{" "}
                <span className="text-amber-700 dark:text-amber-400">
                  Ödeme bekleniyor
                </span>
              </span>
              <Button
                className="h-9"
                render={<Link href={`/odeme/${order.id}`} />}
                size="sm"
              >
                <CreditCard className="size-3.5" />
                Ödemeyi Tamamla
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MyServicePackages() {
  const query = useMyServicePackagesQuery();
  const purchases = query.data ?? [];
  const ordersQuery = useOrdersQuery();
  const pendingPackageOrders = (ordersQuery.data ?? []).filter(
    (order) =>
      order.status === ORDER_STATUSES.PENDING &&
      order.items.some((item) => item.itemType === "SERVICE_PACKAGE")
  );

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Satın Aldığım Paketler
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {purchases.length} paket
          </p>
        </div>
        <Button
          className="h-10"
          render={<Link href="/paketler" />}
          variant="outline"
        >
          <Package className="size-4" />
          Paketleri Keşfet
        </Button>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <PendingPackageOrders orders={pendingPackageOrders} />

        {query.isPending && (
          <div className="flex justify-center py-16">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {query.isError && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
            <CircleAlert className="size-6 text-destructive" />
            <p className="text-sm text-muted-foreground">
              {getQueryErrorMessage(query.error)}
            </p>
            <Button onClick={() => query.refetch()} variant="outline">
              Tekrar Dene
            </Button>
          </div>
        )}

        {query.isSuccess && purchases.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <PackageOpen className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Henüz satın aldığınız paket yok</p>
            <p className="text-sm text-muted-foreground">
              {pendingPackageOrders.length > 0
                ? "Paketiniz ödeme tamamlandığında burada görünecek."
                : "Size uygun bir paket seçip hemen başlayabilirsiniz"}
            </p>
            <Button className="mt-1 h-10" render={<Link href="/paketler" />}>
              <PackageCheck className="size-4" />
              Paketleri Görüntüle
            </Button>
          </div>
        )}

        {purchases.map((purchase) => {
          const pkg = purchase.package;
          return (
            <Link
              className="group block rounded-xl bg-card text-sm text-card-foreground ring-1 ring-foreground/10 transition-shadow hover:shadow-md"
              href={`/dashboard/customer/paketlerim/${purchase.id}`}
              key={purchase.id}
            >
              <Card className="border-0 shadow-none ring-0 transition-colors group-hover:bg-accent/30">
                <CardHeader>
                  <CardTitle className="text-base">
                    {pkg?.name ?? `Paket #${purchase.service_package_id}`}
                  </CardTitle>
                  <CardDescription>
                    {pkg?.category?.name ?? "Kategori yok"} · Satın alma:{" "}
                    {formatDateTimeTr(purchase.purchasedAt)}
                  </CardDescription>
                  <CardAction className="flex flex-col items-end gap-1.5">
                    <StatusBadge status={purchase.status} />
                    {formatPrice(purchase.price) && (
                      <span className="text-xs text-muted-foreground">
                        {formatPrice(purchase.price)}
                      </span>
                    )}
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                    <span data-testid="package-expires-at">
                      Son kullanım:{" "}
                      {purchase.expiresAt
                        ? formatDateTr(purchase.expiresAt)
                        : "Süresiz"}
                    </span>
                    {packageIsUsable(purchase) && (
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        Kullanılabilir
                      </span>
                    )}
                  </div>
                  <UsageSummary purchase={purchase} />
                  {purchaseIsLowBalance(purchase) && (
                    <p
                      className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400"
                      data-testid="package-low-balance"
                    >
                      Bu pakette son 1 seans hakkınız kaldı.
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
