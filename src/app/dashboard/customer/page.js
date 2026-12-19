"use client";

import Link from "next/link";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Clock,
  CreditCard,
  GraduationCap,
  LoaderCircle,
  MapPin,
  Package,
  ReceiptText,
  Store,
  User,
  Video,
} from "lucide-react";
import { RequireRole } from "@/components/require-role";
import { useAuth } from "@/lib/auth-hooks";
import {
  packageIsUsable,
  purchaseIsLowBalance,
  useMyServicePackagesQuery,
} from "@/lib/service-packages";
import { useAppointmentsQuery } from "@/lib/appointments";
import { ORDER_STATUSES, useOrdersQuery } from "@/lib/orders";
import { useMyCoursesQuery } from "@/lib/courses";
import { useMyAddressesQuery, isBillingAddress } from "@/lib/addresses";
import { formatDateTimeTr, formatPrice } from "@/lib/format";
import {
  ItemTypeIcon,
  OrderStatusPill,
  orderItemsSummary,
  primaryItemType,
} from "@/components/payments/customer-order-ui";

// Portaldaki tüm bölümler (sol menüyle aynı sayfalar).
const SECTIONS = [
  {
    title: "Randevu Al",
    description: "Hizmetleri inceleyin, uygun saate seans planlayın",
    href: "/hizmetler",
    icon: CalendarPlus,
  },
  {
    title: "Randevular & Takvim",
    description: "Yaklaşan ve geçmiş randevularınız",
    href: "/appointments",
    icon: CalendarDays,
  },
  {
    title: "Seans Paketlerim",
    description: "Paketleriniz ve kalan seans haklarınız",
    href: "/dashboard/customer/paketlerim",
    icon: Package,
  },
  {
    title: "Siparişlerim",
    description: "Satın alımlarınız, ödemeler ve sözleşmeler",
    href: "/dashboard/customer/siparislerim",
    icon: ReceiptText,
  },
  {
    title: "Eğitimlerim",
    description: "Satın aldığınız ve size atanan eğitimler",
    href: "/dashboard/egitimlerim",
    icon: GraduationCap,
  },
  {
    title: "Mağaza",
    description: "Dijital ve fiziksel ürünler",
    href: "/urunler",
    icon: Store,
  },
  {
    title: "Profilim & Bilgilerim",
    description: "Kişisel bilgiler, adres ve fatura bilgileri",
    href: "/dashboard/customer/profil",
    icon: User,
  },
];

export default function CustomerDashboardPage() {
  return (
    <RequireRole role="CUSTOMER">
      <CustomerHome />
    </RequireRole>
  );
}

function StatCard({ icon: Icon, label, value, hint, href, loading }) {
  return (
    <Link
      className="group flex items-center gap-4 rounded-2xl bg-surface-container-lowest p-5 shadow-sm transition-shadow hover:shadow-md"
      href={href}
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blush-surface text-primary">
        <Icon className="size-6 text-accent-gold" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
          {label}
        </span>
        <span className="font-headline-sm text-headline-sm font-bold text-primary">
          {loading ? (
            <LoaderCircle className="my-1.5 size-5 animate-spin text-secondary" />
          ) : (
            value
          )}
        </span>
        {hint && (
          <span className="truncate font-body-sm text-body-sm text-on-surface-variant">
            {hint}
          </span>
        )}
      </span>
    </Link>
  );
}

function SectionHeader({ title, href, linkLabel = "Tümünü Gör" }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-title-lg text-title-lg text-primary">{title}</h2>
      {href && (
        <Link
          className="inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-burgundy-light transition-colors hover:text-primary"
          href={href}
        >
          {linkLabel}
          <ArrowRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

function CustomerHome() {
  const { user } = useAuth();
  const packagesQuery = useMyServicePackagesQuery();
  const appointmentsQuery = useAppointmentsQuery();
  const ordersQuery = useOrdersQuery();
  const coursesQuery = useMyCoursesQuery();
  const addressesQuery = useMyAddressesQuery();

  const usablePackages = (packagesQuery.data ?? []).filter(packageIsUsable);
  const lowBalancePackages = (packagesQuery.data ?? []).filter(
    purchaseIsLowBalance
  );
  const remainingSessions = usablePackages.reduce(
    (total, purchase) => total + (purchase.remainingQuantity ?? 0),
    0
  );

  const fetchedAt = appointmentsQuery.dataUpdatedAt;
  const upcoming = (appointmentsQuery.data ?? [])
    .filter(
      (item) =>
        item.status !== "CANCELLED" &&
        item.status !== "COMPLETED" &&
        item.startAt &&
        new Date(item.startAt).getTime() > fetchedAt
    )
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const nextAppointment = upcoming[0] ?? null;
  const nextDate = nextAppointment ? new Date(nextAppointment.startAt) : null;

  const orders = [...(ordersQuery.data ?? [])].sort(
    (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0)
  );
  const pendingOrders = orders.filter(
    (order) => order.status === ORDER_STATUSES.PENDING
  );
  // P11-B12: iptal / iade edilen siparişler sayaçta sayılmaz.
  const activeOrders = orders.filter(
    (order) =>
      order.status !== ORDER_STATUSES.CANCELLED &&
      order.status !== ORDER_STATUSES.REFUNDED
  );
  const closedOrderCount = orders.length - activeOrders.length;
  const orderHint =
    pendingOrders.length > 0
      ? `${pendingOrders.length} ödeme bekliyor`
      : activeOrders.length > 0
        ? "Tüm ödemeler tamam"
        : closedOrderCount > 0
          ? `Aktif sipariş yok · ${closedOrderCount} iptal/iade`
          : "Henüz siparişiniz yok";
  const recentOrders = orders.slice(0, 3);
  const courseCount = (coursesQuery.data ?? []).length;
  const missingBilling =
    addressesQuery.isSuccess && !addressesQuery.data.some(isBillingAddress);

  return (
    <div className="w-full flex-1 px-4 py-6 lg:px-8">
      {/* Karşılama */}
      <div className="relative w-full overflow-hidden rounded-2xl bg-surface-container-low p-6 shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 size-80 rounded-full bg-secondary-container/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-10 right-40 size-64 rounded-full bg-tertiary-fixed/15 blur-2xl" />
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline-lg text-headline-lg tracking-tight text-primary">
              Hoş Geldiniz,{" "}
              <span className="font-serif font-normal italic">
                {user?.first_name ?? user?.name ?? "Danışan"}
              </span>
            </h1>
            <p className="max-w-2xl font-body-md text-body-md text-on-surface-variant">
              Randevularınızı, paketlerinizi, siparişlerinizi ve
              eğitimlerinizi buradan takip edebilirsiniz.
            </p>
          </div>
          <Link
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-primary px-6 py-3 font-label-lg text-label-lg font-semibold text-on-primary shadow-md transition-colors hover:bg-burgundy-light md:self-center"
            href="/hizmetler"
          >
            <CalendarPlus className="size-4" />
            Randevu Al
          </Link>
        </div>
      </div>

      {/* Uyarılar */}
      {(pendingOrders.length > 0 ||
        missingBilling ||
        lowBalancePackages.length > 0) && (
        <div className="mt-6 flex flex-col gap-3">
          {lowBalancePackages.map((purchase) => (
            <Link
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 transition-colors hover:bg-amber-500/10"
              data-testid="package-low-balance"
              href={`/dashboard/customer/paketlerim/${purchase.id}`}
              key={`low-${purchase.id}`}
            >
              <span className="flex items-center gap-3">
                <Package className="size-5 shrink-0 text-amber-600" />
                <span className="font-body-md text-body-md text-on-surface">
                  {purchase.package?.name ? (
                    <strong className="font-semibold">
                      {purchase.package.name}:{" "}
                    </strong>
                  ) : null}
                  Bu pakette son 1 seans hakkınız kaldı.
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-label-md text-label-md font-semibold text-amber-700">
                Paketlerim
                <ChevronRight className="size-4" />
              </span>
            </Link>
          ))}
          {pendingOrders.length > 0 && (
            <Link
              className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-4 transition-colors hover:bg-amber-500/10"
              href={
                pendingOrders.length === 1
                  ? `/odeme/${pendingOrders[0].id}`
                  : "/dashboard/customer/siparislerim"
              }
            >
              <span className="flex items-center gap-3">
                <CreditCard className="size-5 shrink-0 text-amber-600" />
                <span className="font-body-md text-body-md text-on-surface">
                  <strong className="font-semibold">
                    {pendingOrders.length} sipariş
                  </strong>{" "}
                  ödemenizi bekliyor.
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-label-md text-label-md font-semibold text-amber-700">
                {pendingOrders.length === 1 ? "Ödemeyi Tamamla" : "Siparişlere Git"}
                <ChevronRight className="size-4" />
              </span>
            </Link>
          )}
          {missingBilling && (
            <Link
              className="flex items-center justify-between gap-3 rounded-2xl border border-border-delicate bg-surface-container-lowest px-5 py-4 transition-colors hover:bg-blush-surface"
              href="/dashboard/customer/profil#adresler"
            >
              <span className="flex items-center gap-3">
                <MapPin className="size-5 shrink-0 text-accent-gold" />
                <span className="font-body-md text-body-md text-on-surface">
                  Fatura bilgileriniz eksik. Faturanızın düzenlenebilmesi için
                  bir fatura adresi ekleyin.
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-on-surface-variant" />
            </Link>
          )}
        </div>
      )}

      {/* Özet */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          hint={
            nextDate
              ? format(nextDate, "d MMMM, HH:mm", { locale: tr })
              : "Planlanmış randevu yok"
          }
          href="/appointments"
          icon={CalendarDays}
          label="Yaklaşan Randevu"
          loading={appointmentsQuery.isPending}
          value={upcoming.length}
        />
        <StatCard
          hint={
            usablePackages.length > 0
              ? `${usablePackages.length} aktif paket`
              : "Aktif paketiniz yok"
          }
          href="/dashboard/customer/paketlerim"
          icon={Package}
          label="Kalan Seans"
          loading={packagesQuery.isPending}
          value={remainingSessions}
        />
        <StatCard
          hint={orderHint}
          href="/dashboard/customer/siparislerim"
          icon={ReceiptText}
          label="Siparişler"
          loading={ordersQuery.isPending}
          value={activeOrders.length}
        />
        <StatCard
          hint="Kayıtlı olduğunuz eğitimler"
          href="/dashboard/egitimlerim"
          icon={GraduationCap}
          label="Eğitimlerim"
          loading={coursesQuery.isPending}
          value={courseCount}
        />
      </div>

      {/* Yaklaşan randevu + son siparişler */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
          <SectionHeader href="/appointments" title="Sıradaki Randevunuz" />
          {appointmentsQuery.isPending ? (
            <div className="flex justify-center py-8">
              <LoaderCircle className="size-5 animate-spin text-secondary" />
            </div>
          ) : nextAppointment ? (
            <div className="flex items-center gap-4 rounded-xl bg-surface-container-low p-4">
              <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-blush-surface text-primary">
                <span className="font-headline-sm text-headline-sm font-bold leading-none">
                  {format(nextDate, "d")}
                </span>
                <span className="font-label-sm text-label-sm uppercase">
                  {format(nextDate, "MMM", { locale: tr })}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-title-md text-title-md font-medium text-primary">
                  {nextAppointment.serviceName ?? "Seans"}
                </p>
                <p className="truncate font-body-sm text-body-sm text-on-surface-variant">
                  {nextAppointment.consultantName}
                </p>
                <p className="mt-1 flex items-center gap-3 font-label-md text-label-md text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5 text-accent-gold" />
                    {format(nextDate, "HH:mm")}
                  </span>
                  <span className="flex items-center gap-1">
                    <Video className="size-3.5 text-accent-gold" />
                    Online
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-delicate px-4 py-8 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                Yaklaşan randevunuz bulunmuyor.
              </p>
              <Link
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-label-md text-label-md font-semibold text-on-primary hover:bg-burgundy-light"
                href="/hizmetler"
              >
                <CalendarPlus className="size-4" />
                Randevu Al
              </Link>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
          <SectionHeader
            href="/dashboard/customer/siparislerim"
            title="Son Siparişlerim"
          />
          {ordersQuery.isPending ? (
            <div className="flex justify-center py-8">
              <LoaderCircle className="size-5 animate-spin text-secondary" />
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-delicate px-4 py-8 text-center">
              <p className="font-body-md text-body-md text-on-surface-variant">
                Henüz siparişiniz yok.
              </p>
              <Link
                className="inline-flex items-center gap-2 rounded-xl border border-border-delicate px-5 py-2.5 font-label-md text-label-md font-semibold text-primary hover:bg-blush-surface"
                href="/urunler"
              >
                <Store className="size-4" />
                Mağazaya Göz At
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <Link
                    className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-container-low"
                    href={`/dashboard/customer/siparislerim/${order.id}`}
                  >
                    <ItemTypeIcon
                      className="size-10"
                      type={primaryItemType(order)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-body-md text-body-md font-medium text-on-surface">
                        {orderItemsSummary(order, 1)}
                      </span>
                      <span className="block font-body-sm text-body-sm text-on-surface-variant">
                        {formatDateTimeTr(order.createdAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-body-md text-body-md font-semibold text-primary">
                        {formatPrice(order.totalAmount)}
                      </span>
                      <OrderStatusPill status={order.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Tüm bölümler */}
      <div className="mt-8">
        <SectionHeader title="Hızlı Erişim" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SECTIONS.map((section) => (
            <Link
              className="group flex items-center gap-4 rounded-2xl bg-surface-container-lowest p-5 shadow-sm transition-shadow hover:shadow-md"
              href={section.href}
              key={section.href}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blush-surface text-primary transition-transform group-hover:scale-105">
                <section.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-title-md text-title-md text-primary">
                  {section.title}
                </span>
                <span className="block font-body-sm text-body-sm text-on-surface-variant">
                  {section.description}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
