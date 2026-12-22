"use client";

import { useState } from "react";
import {
  CircleAlert,
  LoaderCircle,
  ReceiptText,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PURCHASE_STATUS_BADGE_CLASSES,
  PURCHASE_STATUS_LABELS,
  purchaseIsLowBalance,
  useCustomerServicePackagesQuery,
} from "@/lib/service-packages";
import { formatDateTr, formatDateTimeTr, formatPrice } from "@/lib/format";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { cn } from "@/lib/utils";

function PurchaseStatusBadge({ status }) {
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

function LowBalanceBadge({ purchase }) {
  if (!purchaseIsLowBalance(purchase)) return null;
  return (
    <span
      className="mt-0.5 inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
      data-testid="package-low-balance"
    >
      Son 1 seans
    </span>
  );
}

// Backend sipariş bağını (order_id / order_no) gönderiyorsa gösterilir.
function OrderLink({ purchase }) {
  if (!Object.prototype.hasOwnProperty.call(purchase, "order_id")) return null;
  if (!purchase.order_id) {
    return (
      <span className="block text-xs text-amber-700 dark:text-amber-400">
        Siparişsiz
      </span>
    );
  }
  return (
    <span className="block text-xs">
      Sipariş: {purchase.order_no ?? purchase.order?.order_no ?? `#${purchase.order_id}`}
    </span>
  );
}

export function CustomerServicePackagesManager() {
  const query = useCustomerServicePackagesQuery();
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const term = search.trim().toLocaleLowerCase("tr");

  const purchases = (query.data ?? [])
    .filter((purchase) =>
      statusFilter ? purchase.status === statusFilter : true
    )
    .filter((purchase) => {
      if (!term) return true;
      const haystack = [
        purchase.customer?.name,
        purchase.customer?.email,
        purchase.customer?.phone,
        purchase.package?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
      return haystack.includes(term);
    });

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Paket Satın Alımları
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {query.isSuccess ? `${purchases.length} satın alım` : "Müşteri paket satın alımları"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Müşteri veya paket ara"
            className="h-10 w-56 pl-8"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Müşteri veya paket ara"
            type="search"
            value={search}
          />
        </div>
        <select
          className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          onChange={(event) => setStatusFilter(event.target.value)}
          value={statusFilter}
          aria-label="Durum filtresi"
        >
          <option value="">Tüm durumlar</option>
          {Object.entries(PURCHASE_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        </div>
      </div>

      <div className="mt-4">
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
            <ReceiptText className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Satın alım bulunmuyor</p>
            <p className="text-sm text-muted-foreground">
              Müşteriler paket satın aldığında burada listelenir
            </p>
          </div>
        )}

        {query.isSuccess && purchases.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Müşteri</TableHead>
                    <TableHead>Paket</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Fiyat</TableHead>
                    <TableHead>Satın Alma</TableHead>
                    <TableHead>Kullanım</TableHead>
                    <TableHead>Durum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((purchase) => (
                    <TableRow key={purchase.id}>
                      <TableCell className="pl-4 font-medium">
                        {purchase.customer?.name ?? `#${purchase.customer_id}`}
                      </TableCell>
                      <TableCell>
                        {purchase.package?.name ?? `#${purchase.service_package_id}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {purchase.package?.category?.name || "—"}
                      </TableCell>
                      <TableCell>
                        {formatPrice(purchase.price) ?? "—"}
                        <span className="text-muted-foreground">
                          <OrderLink purchase={purchase} />
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDateTimeTr(purchase.purchasedAt)}
                        {purchase.expiresAt && (
                          <span className="block text-xs">
                            Son: {formatDateTr(purchase.expiresAt)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {purchase.usedQuantity}/{purchase.totalQuantity}
                        <span className="block text-xs">
                          Kalan: {purchase.remainingQuantity}
                        </span>
                        <LowBalanceBadge purchase={purchase} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <PurchaseStatusBadge status={purchase.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-col gap-3 md:hidden">
              {purchases.map((purchase) => (
                <div className="rounded-xl border bg-card p-4" key={purchase.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {purchase.package?.name ?? `#${purchase.service_package_id}`}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {purchase.customer?.name ?? `#${purchase.customer_id}`}
                        {purchase.package?.category
                          ? ` · ${purchase.package.category.name}`
                          : ""}
                      </p>
                    </div>
                    <PurchaseStatusBadge status={purchase.status} />
                  </div>
                  <div className="mt-2 flex flex-col gap-0.5 text-xs text-muted-foreground">
                    <span>{formatPrice(purchase.price) ?? "—"}</span>
                    <span>Satın alma: {formatDateTimeTr(purchase.purchasedAt)}</span>
                    {purchase.expiresAt && (
                      <span>Son kullanım: {formatDateTr(purchase.expiresAt)}</span>
                    )}
                    <span>
                      Kullanım: {purchase.usedQuantity}/{purchase.totalQuantity} ·
                      Kalan: {purchase.remainingQuantity}
                    </span>
                    <OrderLink purchase={purchase} />
                    <LowBalanceBadge purchase={purchase} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
