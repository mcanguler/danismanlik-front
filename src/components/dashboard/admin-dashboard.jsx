"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CalendarRange,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  PackageOpen,
  ReceiptText,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  APPOINTMENT_STATUS_BADGE_CLASSES,
  APPOINTMENT_STATUS_LABELS,
} from "@/lib/appointments";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
} from "@/lib/orders";
import {
  formatDateTr,
  formatDateTimeTr,
  formatPrice,
  formatTimeTr,
  TR_WEEKDAYS_SHORT,
} from "@/lib/format";
import {
  useAdminDashboardQuery,
} from "@/lib/dashboard";

const KPI_CARDS = [
  {
    key: "appointmentsToday",
    label: "Bugünkü Randevular",
    hint: "İptaller hariç",
    icon: CalendarDays,
    kind: "count",
  },
  {
    key: "appointmentsThisMonth",
    label: "Bu Ay Randevular",
    hint: "İptaller hariç",
    icon: CalendarRange,
    kind: "count",
  },
  {
    key: "revenueThisMonth",
    label: "Bu Ay Ciro",
    icon: CreditCard,
    kind: "price",
  },
  {
    key: "newCustomers",
    label: "Bu Ay Yeni Müşteri",
    icon: UserPlus,
    kind: "count",
  },
  {
    key: "pendingOrders",
    label: "Ödeme Bekleyen Siparişler",
    icon: PackageOpen,
    kind: "count",
  },
  {
    key: "pendingPayments",
    label: "Açık Ödeme Denemeleri",
    icon: ReceiptText,
    kind: "count",
  },
];

const REVENUE_RANGES = {
  last7Days: { label: "7 Gün" },
  last30Days: { label: "30 Gün" },
};

// Uyarılar ilgili listeyi ilgili filtre önceden seçili olarak açar.
const ALERT_LINKS = {
  pendingAppointments: {
    label: "Bekleyen randevular",
    href: "/dashboard/admin/randevular?status=PENDING",
  },
  failedPayments: {
    label: "Başarısız ödemeler",
    href: "/dashboard/admin/odemeler?status=FAILED",
  },
  unreadContactMessages: {
    label: "Okunmamış iletişimler",
    href: "/dashboard/admin/iletisim-formlari?is_read=0",
  },
  pendingBlogComments: {
    label: "Onay bekleyen blog yorumları",
    href: "/dashboard/admin/blog-yorumlari?is_approved=0",
  },
};

/** Yerel saatle YYYY-MM-DD */
function isoDay(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function kpiHref(key) {
  const now = new Date();
  const today = isoDay(now);
  const monthStart = isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
  switch (key) {
    case "appointmentsToday":
      return `/dashboard/admin/randevular?start_from=${today}&start_to=${today}`;
    case "appointmentsThisMonth":
      return `/dashboard/admin/randevular?start_from=${monthStart}&start_to=${today}`;
    case "revenueThisMonth":
      return `/dashboard/admin/odemeler?status=SUCCESS&created_from=${monthStart}&created_to=${today}`;
    case "newCustomers":
      return "/dashboard/admin/musteriler";
    case "pendingOrders":
      return "/dashboard/admin/siparisler?status=PENDING";
    case "pendingPayments":
      return "/dashboard/admin/odemeler?status=PENDING";
    default:
      return null;
  }
}

function KpiValue({ value, kind }) {
  if (kind === "price") {
    return <span>{formatPrice(value) ?? "—"}</span>;
  }
  return <span>{value}</span>;
}

function KpiSection({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
      {KPI_CARDS.map((card) => {
        const href = kpiHref(card.key);
        const content = (
          <Card
            className={cn(
              "h-full gap-1 py-4 transition-colors",
              href && "group-hover:bg-blush-surface/40 group-hover:ring-primary-container/30"
            )}
          >
            <CardContent className="flex flex-col gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-blush-surface text-primary-container">
                <card.icon className="size-4.5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {card.label}
              </span>
              <span className="text-xl font-semibold tracking-tight text-primary">
                <KpiValue kind={card.kind} value={stats[card.key]} />
              </span>
              {card.hint && (
                <span className="text-[11px] text-muted-foreground">{card.hint}</span>
              )}
            </CardContent>
          </Card>
        );
        return href ? (
          <Link
            className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            href={href}
            key={card.key}
          >
            {content}
          </Link>
        ) : (
          <div key={card.key}>{content}</div>
        );
      })}
    </div>
  );
}

const TR_MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** Eksen için "yuvarlak" üst sınır: 1, 2, 2.5, 5 × 10^n */
function niceCeil(value) {
  if (value <= 0) return 0;
  const exp = 10 ** Math.floor(Math.log10(value));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function parseDay(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function RevenueChart({ revenue }) {
  const [range, setRange] = useState("last7Days");
  const [selected, setSelected] = useState(null);
  const series = revenue[range] ?? [];
  const total = series.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const max = Math.max(...series.map((row) => row.amount), 0);
  const axisMax = niceCeil(max);
  const isEmpty = series.length === 0 || total === 0;
  const is30 = range === "last30Days";
  const rangeLabel = REVENUE_RANGES[range].label.replace("Gün", "gün");
  const firstDate = series.length ? parseDay(series[0].date) : null;
  const lastDate = series.length ? parseDay(series[series.length - 1].date) : null;
  const periodText =
    firstDate && lastDate ? `${formatDateTr(series[0].date)} – ${formatDateTr(series[series.length - 1].date)}` : "";
  const peak = series.reduce((best, row) => (row.amount > (best?.amount ?? 0) ? row : best), null);
  const summary = isEmpty
    ? `Son ${rangeLabel} içinde tahsil edilen ciro yok.`
    : `Son ${rangeLabel} toplam ciro ${formatPrice(total)}. En yüksek gün ${formatDateTr(peak.date)}: ${formatPrice(peak.amount)}.`;
  const active = selected ? series.find((row) => row.date === selected) : null;

  const changeRange = (value) => {
    setRange(value);
    setSelected(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ciro Grafiği</CardTitle>
        <CardDescription>
          Günlük tahsil edilen ciro (TL){periodText ? ` · ${periodText}` : ""}
        </CardDescription>
        <CardAction>
          {/* Seçim yalnızca renkle değil, aria-pressed ve kalın yazıyla da belirtilir */}
          <div className="flex rounded-full bg-muted p-1" role="group" aria-label="Dönem">
            {Object.entries(REVENUE_RANGES).map(([value, config]) => (
              <button
                aria-pressed={range === value}
                className={cn(
                  "min-h-9 rounded-full px-4 py-1.5 text-sm transition-colors",
                  range === value
                    ? "bg-primary-container font-semibold text-on-primary shadow-sm"
                    : "font-medium text-muted-foreground hover:text-primary"
                )}
                key={value}
                type="button"
                onClick={() => changeRange(value)}
              >
                {config.label}
              </button>
            ))}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Toplam (son {rangeLabel})</p>
            <p className="text-2xl font-semibold tracking-tight text-primary">
              {formatPrice(total) ?? "0 TL"}
            </p>
          </div>
          {/* Dokunmatikte title görünmediği için seçilen günün değeri burada gösterilir */}
          <p aria-live="polite" className="min-h-5 text-sm text-on-surface">
            {active ? (
              <>
                <span className="text-muted-foreground">{formatDateTr(active.date)}: </span>
                <span className="font-semibold">{formatPrice(active.amount) ?? "0 TL"}</span>
              </>
            ) : !isEmpty ? (
              <span className="text-xs text-muted-foreground">Ayrıntı için bir çubuğa dokunun</span>
            ) : null}
          </p>
        </div>

        {isEmpty ? (
          <div className="flex h-44 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-center">
            <p className="text-sm font-medium text-on-surface">Bu dönemde ciro yok</p>
            <p className="text-xs text-muted-foreground">
              Son {rangeLabel} içinde tahsil edilmiş ödeme bulunmuyor.
            </p>
          </div>
        ) : (
          <figure className="m-0">
            <figcaption className="sr-only">{summary}</figcaption>
            <div className="flex gap-2" role="img" aria-label={summary}>
              {/* Y ekseni */}
              <div aria-hidden="true" className="flex h-44 w-14 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground">
                <span>{formatPrice(axisMax)}</span>
                <span>{formatPrice(axisMax / 2)}</span>
                <span>0</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative h-44">
                  {/* Izgara */}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                    <div className="border-t border-dashed border-border" />
                    <div className="border-t border-dashed border-border" />
                    <div className="border-t border-border" />
                  </div>
                  <div className={cn("relative flex h-full items-end", is30 ? "gap-px sm:gap-0.5" : "gap-1.5 sm:gap-3")}>
                    {series.map((row) => {
                      const height = axisMax > 0 && row.amount > 0 ? Math.max((row.amount / axisMax) * 100, 2) : 0;
                      const isSelected = selected === row.date;
                      return (
                        <button
                          aria-hidden="true"
                          className="group flex h-full min-w-0 flex-1 items-end justify-center"
                          key={row.date}
                          onClick={() => setSelected(isSelected ? null : row.date)}
                          tabIndex={-1}
                          title={`${formatDateTr(row.date)} — ${formatPrice(row.amount) ?? "0 TL"}`}
                          type="button"
                        >
                          <span
                            className={cn(
                              "block w-full rounded-t-sm transition-colors",
                              isSelected ? "bg-primary-container" : "bg-primary-container/70 group-hover:bg-primary-container"
                            )}
                            style={{ height: `${height}%` }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* X ekseni: 30 günde yalnızca her 5. gün ve ay başı etiketlenir; ay adı eklenir */}
                <div aria-hidden="true" className={cn("mt-1.5 flex", is30 ? "gap-px sm:gap-0.5" : "gap-1.5 sm:gap-3")}>
                  {series.map((row, index) => {
                    const date = parseDay(row.date);
                    let label = "";
                    if (!date) label = row.date;
                    else if (!is30) label = TR_WEEKDAYS_SHORT[(date.getDay() + 6) % 7];
                    else {
                      const isMonthStart = date.getDate() === 1;
                      const isEdge = index === 0 || index === series.length - 1;
                      // Ay başına / son güne 2 günden yakın ara etiketler çakışmasın diye atlanır
                      const nearAnchor = series.some((other, otherIndex) => {
                        if (otherIndex === index || Math.abs(otherIndex - index) > 2) return false;
                        const otherDate = parseDay(other.date);
                        return otherDate?.getDate() === 1 || otherIndex === series.length - 1;
                      });
                      if (isMonthStart || isEdge || (index % 5 === 0 && !nearAnchor)) {
                        label = isMonthStart || index === 0 ? `${date.getDate()} ${TR_MONTHS_SHORT[date.getMonth()]}` : String(date.getDate());
                      }
                    }
                    return (
                      <span className="relative min-w-0 flex-1 text-center text-[11px] text-muted-foreground" key={row.date}>
                        {label && (
                          <span className={cn(is30 && "absolute left-1/2 -translate-x-1/2 whitespace-nowrap", !is30 && "block truncate")}>
                            {label}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
            {/* Ekran okuyucular için tablo karşılığı */}
            <table className="sr-only">
              <caption>Günlük ciro, son {rangeLabel}</caption>
              <thead>
                <tr>
                  <th scope="col">Tarih</th>
                  <th scope="col">Ciro</th>
                </tr>
              </thead>
              <tbody>
                {series.map((row) => (
                  <tr key={row.date}>
                    <td>{formatDateTr(row.date)}</td>
                    <td>{formatPrice(row.amount) ?? "0 TL"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </figure>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Mobil ve dar içerik alanında (md altı ve md–lg arası kenar menü açıkken) kart listesi,
 * geniş ekranda tablo gösterir; böylece sütunlar yatay kaydırmaya gizlenmez.
 */
function ResponsiveList({ items, renderCard, children }) {
  return (
    <>
      <ul className="flex flex-col divide-y divide-border-delicate lg:hidden">
        {items.map((item) => (
          <li className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0" key={item.id}>
            {renderCard(item)}
          </li>
        ))}
      </ul>
      <div className="hidden lg:block">{children}</div>
    </>
  );
}

function StatusBadge({ classes, label }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        classes
      )}
    >
      {label}
    </span>
  );
}

function TodayAppointmentsCard({ appointments }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Link className="hover:underline underline-offset-2" href={kpiHref("appointmentsToday")}>
            Bugünkü Randevular
          </Link>
        </CardTitle>
        <CardDescription>
          {appointments.length > 0
            ? `${appointments.length} randevu planlandı (iptaller hariç)`
            : "Bugün için planlanmış randevu yok."}
        </CardDescription>
        <CardAction>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" render={<Link href="/takvim" />}>
              Takvim
            </Button>
            <Button size="sm" render={<Link href="/appointments/yeni" />}>
              Randevu oluştur
            </Button>
          </div>
        </CardAction>
      </CardHeader>
      {appointments.length > 0 && (
      <CardContent>
          <ResponsiveList
            items={appointments}
            renderCard={(appointment) => (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{formatTimeTr(appointment.startAt) ?? "—"}</span>
                  <StatusBadge
                    classes={APPOINTMENT_STATUS_BADGE_CLASSES[appointment.status]}
                    label={APPOINTMENT_STATUS_LABELS[appointment.status] ?? appointment.status}
                  />
                </div>
                <p className="font-medium text-primary">{appointment.customerName}</p>
                <p className="text-xs text-muted-foreground">
                  {appointment.service} · {appointment.consultantName}
                </p>
              </>
            )}
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Saat</TableHead>
                <TableHead>Müşteri</TableHead>
                <TableHead>Danışman</TableHead>
                <TableHead>Hizmet</TableHead>
                <TableHead className="pr-4">Durum</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.map((appointment) => (
                <TableRow key={appointment.id}>
                  <TableCell className="pl-4 font-medium">
                    {formatTimeTr(appointment.startAt) ?? "—"}
                  </TableCell>
                  <TableCell>{appointment.customerName}</TableCell>
                  <TableCell>{appointment.consultantName}</TableCell>
                  <TableCell>{appointment.service}</TableCell>
                  <TableCell className="pr-4">
                    <StatusBadge
                      classes={
                        APPOINTMENT_STATUS_BADGE_CLASSES[appointment.status]
                      }
                      label={
                        APPOINTMENT_STATUS_LABELS[appointment.status] ??
                        appointment.status
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </ResponsiveList>
      </CardContent>
      )}
    </Card>
  );
}

function RecentOrdersCard({ orders }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Link className="hover:underline underline-offset-2" href="/dashboard/admin/siparisler">
            Son Siparişler
          </Link>
        </CardTitle>
        <CardDescription>En son oluşturulan 10 sipariş</CardDescription>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Henüz sipariş bulunmuyor.
          </p>
        ) : (
          <ResponsiveList
            items={orders}
            renderCard={(order) => (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{order.orderNo}</span>
                  <span className="font-semibold text-primary-container">
                    {formatPrice(order.total) ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-on-surface">{order.customerName}</span>
                  <StatusBadge
                    classes={ORDER_STATUS_BADGE_CLASSES[order.status]}
                    label={ORDER_STATUS_LABELS[order.status] ?? order.status}
                  />
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDateTimeTr(order.createdAt) ?? "—"}
                </span>
              </>
            )}
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Sipariş No</TableHead>
                <TableHead>Müşteri</TableHead>
                <TableHead>Tutar</TableHead>
                <TableHead>Durum</TableHead>
                <TableHead className="pr-4">Tarih</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="pl-4 font-medium">
                    {order.orderNo}
                  </TableCell>
                  <TableCell>{order.customerName}</TableCell>
                  <TableCell>{formatPrice(order.total) ?? "—"}</TableCell>
                  <TableCell>
                    <StatusBadge
                      classes={ORDER_STATUS_BADGE_CLASSES[order.status]}
                      label={ORDER_STATUS_LABELS[order.status] ?? order.status}
                    />
                  </TableCell>
                  <TableCell className="pr-4">
                    {formatDateTimeTr(order.createdAt) ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </ResponsiveList>
        )}
      </CardContent>
    </Card>
  );
}

function NewCustomersCard({ customers }) {
  return (
    <Card>
      <CardHeader>
        {/* KPI "Bu Ay Yeni Müşteri" ile karışmasın: bu liste dönemsiz son 10 kayıttır */}
        <CardTitle>
          <Link className="hover:underline underline-offset-2" href="/dashboard/admin/musteriler">
            Son Kayıt Olan Müşteriler
          </Link>
        </CardTitle>
        <CardDescription>Tüm zamanlar, en son kayıt olan 10 müşteri</CardDescription>
      </CardHeader>
      <CardContent>
        {customers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Henüz müşteri kaydı bulunmuyor.
          </p>
        ) : (
          <ResponsiveList
            items={customers}
            renderCard={(customer) => (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-medium text-primary">{customer.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTr(customer.createdAt) ?? "—"}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">{customer.phone || "—"}</span>
                <span className="break-all text-xs text-muted-foreground">{customer.email || "—"}</span>
              </>
            )}
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Ad</TableHead>
                <TableHead>Telefon</TableHead>
                <TableHead>E-Posta</TableHead>
                <TableHead className="pr-4">Kayıt Tarihi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell className="pl-4 font-medium">
                    {customer.name}
                  </TableCell>
                  <TableCell>{customer.phone || "—"}</TableCell>
                  <TableCell className="max-w-48 truncate">
                    {customer.email || "—"}
                  </TableCell>
                  <TableCell className="pr-4">
                    {formatDateTr(customer.createdAt) ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </ResponsiveList>
        )}
      </CardContent>
    </Card>
  );
}

function AlertsCard({ alerts }) {
  const hasAlerts =
    alerts.pendingAppointments > 0 ||
    alerts.failedPayments > 0 ||
    alerts.unreadContactMessages > 0 ||
    alerts.pendingBlogComments > 0 ||
    alerts.lowStockProducts.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Uyarılar</CardTitle>
        <CardDescription>İşlem bekleyen kayıtlar</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {!hasAlerts ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            İşlem bekleyen kayıt bulunmuyor.
          </p>
        ) : (
          <>
            {Object.entries(ALERT_LINKS).map(([key, config]) =>
              alerts[key] > 0 ? (
                <Link
                  className="flex items-center justify-between gap-3 rounded-lg bg-surface-container-low px-3.5 py-2.5 text-sm transition-colors hover:bg-blush-surface/60"
                  href={config.href}
                  key={key}
                >
                  <span className="flex items-center gap-2 text-primary">
                    <CircleAlert className="size-4 text-accent-gold" />
                    {config.label}
                  </span>
                  <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary">
                    {alerts[key]}
                  </span>
                </Link>
              ) : null
            )}
            {alerts.lowStockProducts.length > 0 && (
              <div className="rounded-lg bg-surface-container-low">
                {/* Diğer uyarı satırlarıyla tutarlı: başlık satırı filtrelenmiş listeye gider */}
                <Link
                  className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm transition-colors hover:bg-blush-surface/60"
                  href={`/dashboard/admin/urunler?max_stock=${alerts.lowStockThreshold}`}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-2 text-primary">
                      <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />
                      Düşük stoklu ürünler
                    </span>
                    <span className="pl-6 text-xs text-muted-foreground">
                      Stoku {alerts.lowStockThreshold} veya altına düşen fiziksel ürünler ve varyasyonlar
                    </span>
                  </span>
                  <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary">
                    {alerts.lowStockProducts.length}
                  </span>
                </Link>
                <ul className="flex flex-col px-1.5 pb-1.5">
                  {alerts.lowStockProducts.map((product) => (
                    <li key={product.id}>
                      <Link
                        className="flex min-h-10 items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-blush-surface/60"
                        href={`/dashboard/admin/urunler/${product.id}`}
                      >
                        <span className="min-w-0 truncate text-on-surface underline-offset-2 hover:underline">
                          {product.title}
                          {product.lowVariations.length > 0 && (
                            <span className="text-muted-foreground">
                              {" · "}
                              {product.lowVariations
                                .map((v) => `${v.label || v.sku}: ${v.stock}`)
                                .join(", ")}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive">
                          Stok: {product.stock}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function TopListCard({ title, description, columns, rows, emptyText }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="flex min-h-24 items-center justify-center text-center text-sm text-muted-foreground">
            {emptyText ?? "Henüz satış verisi bulunmuyor."}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border-delicate">
            {rows.map((row, index) => (
              <li
                className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                key={`${row.id}-${row.title}`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-blush-surface text-xs font-semibold text-primary-container">
                    {index + 1}
                  </span>
                  <span className="min-w-0 truncate font-medium text-primary">
                    {row.title}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  <span className="text-muted-foreground">
                    {row.salesCount} {columns}
                  </span>
                  <span className="w-24 text-right font-semibold text-primary-container">
                    {formatPrice(row.revenue) ?? "—"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function TopSellersSection({ data }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <TopListCard
        columns="satış"
        description="Ödenmiş siparişlerde satış adedine göre ilk 5"
        rows={data.topProducts}
        title="En Çok Satılan Ürünler"
      />
      <TopListCard
        columns="satış"
        description="Ödenmiş siparişlerde satış adedine göre ilk 5"
        rows={data.topCourses}
        title="En Çok Satılan Eğitimler"
      />
      <TopListCard
        columns="randevu"
        description="Onaylanan ve tamamlanan randevu sayısına göre ilk 5"
        emptyText="Henüz onaylanmış veya tamamlanmış randevu bulunmuyor."
        rows={data.topServices}
        title="En Çok Alınan Hizmetler"
      />
      <TopListCard
        columns="satış"
        description="Ödenmiş siparişlerde satış adedine göre ilk 5"
        rows={data.topPackages}
        title="En Çok Satılan Paketler"
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            className="h-28 animate-pulse rounded-xl bg-surface-container-low"
            key={index}
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-surface-container-low" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl bg-surface-container-low" />
        <div className="h-56 animate-pulse rounded-xl bg-surface-container-low" />
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const query = useAdminDashboardQuery();

  if (query.isPending) {
    return (
      <div className="w-full flex-1 px-4 py-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Yönetici Panosu
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mağaza, randevu ve satış özeti
            </p>
          </div>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="w-full flex-1 px-4 py-6">
        <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-16 text-center">
          <CircleAlert className="size-7 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {query.error?.message ?? "Panel verileri yüklenemedi"}
          </p>
          <Button onClick={() => query.refetch()} variant="outline">
            <RefreshCw className="size-4" />
            Tekrar Dene
          </Button>
        </div>
      </div>
    );
  }

  const data = query.data;

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Yönetici Panosu
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mağaza, randevu ve satış özeti
          </p>
        </div>
        <div className="flex items-center gap-3">
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {query.isFetching
            ? "Güncelleniyor…"
            : query.dataUpdatedAt
              ? `Son güncelleme: ${formatTimeTr(new Date(query.dataUpdatedAt).toISOString()) ?? ""}`
              : null}
        </p>
        <Button
          disabled={query.isFetching}
          onClick={async () => {
            const result = await query.refetch();
            if (result.isError) {
              toast.add({ title: "Panel yenilenemedi", type: "error" });
            } else {
              toast.add({ title: "Panel güncellendi", type: "success" });
            }
          }}
          variant="outline"
        >
          {query.isFetching ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Yenile
        </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:gap-6">
        {data.warnings?.length > 0 && (
          <div
            className="flex flex-col gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
            data-testid="pano-uyarilari"
            role="alert"
          >
            {data.warnings.map((warning) => (
              <p
                className="flex items-start gap-2 text-on-surface"
                data-warning-code={warning.code}
                key={warning.code || warning.message}
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <span>{warning.message}</span>
              </p>
            ))}
          </div>
        )}
        <KpiSection stats={data.stats} />
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-5">
          <div className="flex lg:col-span-3 [&>*]:flex-1">
            <RevenueChart revenue={data.revenue} />
          </div>
          <div className="flex lg:col-span-2 [&>*]:flex-1">
            <AlertsCard alerts={data.alerts} />
          </div>
        </div>
        <TodayAppointmentsCard appointments={data.appointments} />
        <TopSellersSection data={data} />
        <RecentOrdersCard orders={data.recentOrders} />
        <NewCustomersCard customers={data.newCustomers} />
      </div>
    </div>
  );
}
