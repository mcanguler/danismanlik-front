"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CircleAlert,
  CreditCard,
  Download,
  FileText,
  LoaderCircle,
  Printer,
} from "lucide-react";
import {
  SiteModal,
  siteModalPrimaryButton,
  siteModalSecondaryButton,
} from "@/components/ui/site-modal";
import {
  ORDER_STATUSES,
  PAYMENT_STATUS_LABELS,
  latestPayment,
  useOrderDownloadsQuery,
  useOrderQuery,
} from "@/lib/orders";
import { CONTRACT_TYPE_LABELS, useOrderContractsQuery } from "@/lib/contracts";
import { useAuth } from "@/lib/auth-hooks";
import { addressLines, isSameOrderAddress } from "@/lib/addresses";
import {
  ContractContent,
  formatContractTitle,
  printContract,
} from "@/components/contract/contract-acceptance";
import {
  CUSTOMER_ITEM_TYPE_LABELS,
  ItemTypeIcon,
  ORDER_STATUS_MESSAGES,
  OrderStatusPill,
} from "@/components/payments/customer-order-ui";
import { RestoreCartButton } from "@/components/payments/order-recovery-actions";
import { formatDateTimeTr, formatPrice } from "@/lib/format";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

function sanitizeFileName(value) {
  return (
    String(value ?? "dijital-dosya")
      .replace(/[\\/:*?"<>|]/g, "-")
      .trim() || "dijital-dosya"
  );
}

const STATUS_PANEL_CLASSES = {
  [ORDER_STATUSES.PENDING]: "border-amber-500/30 bg-amber-500/5",
  [ORDER_STATUSES.PAID]: "border-emerald-500/25 bg-emerald-500/5",
  [ORDER_STATUSES.FAILED]: "border-destructive/25 bg-destructive/5",
};

function Panel({ title, action, children, className }) {
  return (
    <section
      className={cn(
        "rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6",
        className
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-title-md text-title-md font-semibold text-primary">
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Kalem tipine göre müşterinin gideceği yer (randevu, paket, eğitim). */
function itemLink(item, isPaid) {
  if (!isPaid) return null;
  switch (item.itemType) {
    case "APPOINTMENT":
      return { href: "/appointments", label: "Randevularım" };
    case "SERVICE_PACKAGE":
      return { href: "/dashboard/customer/paketlerim", label: "Paketlerim" };
    case "COURSE":
    case "EDUCATION":
      return { href: "/dashboard/egitimlerim", label: "Eğitime Git" };
    default:
      return null;
  }
}

function OrderItemRow({ item, isPaid }) {
  const metadata = item.metadata ?? {};
  const customFields = Array.isArray(metadata.custom_fields)
    ? metadata.custom_fields.filter((field) => field?.values?.length)
    : [];
  const quantity = Number(item.quantity ?? 1);
  const link = itemLink(item, isPaid);
  const isDigital = metadata.product_type === "DIGITAL";

  return (
    <li className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <ItemTypeIcon type={item.itemType} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-body-md text-body-md font-medium text-on-surface">
              {item.name}
            </p>
            <p className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
              {CUSTOMER_ITEM_TYPE_LABELS[item.itemType] ?? "Ürün"}
              {isDigital && " · Dijital"}
              {quantity > 1 &&
                ` · ${quantity} × ${formatPrice(item.unit_price) ?? ""}`}
            </p>
          </div>
          <span className="shrink-0 font-body-md text-body-md font-semibold text-primary">
            {formatPrice(item.total_price) ?? "—"}
          </span>
        </div>

        {item.itemType === "APPOINTMENT" && metadata.start_at && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1 font-body-sm text-body-sm text-on-surface">
            <CalendarDays className="size-3.5 text-accent-gold" />
            {formatDateTimeTr(metadata.start_at)}
          </p>
        )}

        {customFields.length > 0 && (
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-body-sm text-body-sm">
            {customFields.map((field) => (
              <div className="flex gap-1" key={field.key ?? field.name}>
                <dt className="text-on-surface-variant">{field.name}:</dt>
                <dd className="text-on-surface">{field.values.join(", ")}</dd>
              </div>
            ))}
          </dl>
        )}

        {link && (
          <Link
            className="mt-2 inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-burgundy-light hover:text-primary"
            href={link.href}
          >
            {link.label}
            <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
    </li>
  );
}

function SummaryRow({ label, value, emphasis = false, className }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4",
        emphasis
          ? "font-title-md text-title-md font-semibold text-primary"
          : "font-body-md text-body-md text-on-surface-variant",
        className
      )}
    >
      <span>{label}</span>
      <span className={emphasis ? undefined : "text-on-surface"}>{value}</span>
    </div>
  );
}

export function MyOrderDetail({ orderId }) {
  const query = useOrderQuery(orderId);
  const order = query.data;
  const { token } = useAuth();
  // Siparişe kaydedilen tüm sözleşmeler (ön bilgilendirme, mesafeli satış;
  // içeriğe göre hizmet ve eğitim sözleşmesi).
  const contractsQuery = useOrderContractsQuery(orderId, {
    enabled: query.isSuccess && Boolean(orderId),
  });
  const contracts = contractsQuery.data ?? [];
  const [openContractId, setOpenContractId] = useState(null);
  const contract =
    contracts.find((item) => item.id === openContractId) ?? null;
  // Dijital dosyalar yalnızca ödenmiş siparişlerde mevcut.
  const downloadsQuery = useOrderDownloadsQuery(orderId, {
    enabled: query.isSuccess && order?.status === ORDER_STATUSES.PAID,
  });
  const downloads = downloadsQuery.data ?? [];
  const [downloadingId, setDownloadingId] = useState(null);

  const handleDownload = async (download) => {
    setDownloadingId(download.id);
    try {
      const blob = await api.downloadOrderFile(token, orderId, download.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = sanitizeFileName(
        download.product?.title
          ? `${download.product.title} - ${download.title}`
          : download.title
      );
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.add({
        title: "Dosya indirilemedi",
        description:
          error instanceof ApiError
            ? error.message
            : "Beklenmeyen bir hata oluştu",
        type: "error",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  if (query.isPending) {
    return (
      <div className="w-full flex-1 px-4 py-6 lg:px-8">
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-surface-container-lowest py-20 shadow-sm">
          <LoaderCircle className="size-5 animate-spin text-secondary" />
          <span className="font-body-md text-body-md text-on-surface-variant">
            Sipariş yükleniyor...
          </span>
        </div>
      </div>
    );
  }

  if (query.isError) {
    const isNotFound = query.error?.status === 404;
    return (
      <div className="w-full flex-1 px-4 py-6 lg:px-8">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest px-4 py-14 text-center shadow-sm">
          <CircleAlert className="size-8 text-accent-gold" />
          <p className="font-title-lg text-title-lg text-primary">
            {isNotFound ? "Sipariş bulunamadı" : "Sipariş yüklenemedi"}
          </p>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {isNotFound
              ? "Aradığınız sipariş mevcut değil veya hesabınıza ait olmayabilir."
              : getQueryErrorMessage(query.error)}
          </p>
          <Link
            className="mt-2 rounded-xl border border-border-delicate px-5 py-2.5 font-label-md text-label-md font-semibold text-primary hover:bg-blush-surface"
            href="/dashboard/customer/siparislerim"
          >
            Siparişlerime Dön
          </Link>
        </div>
      </div>
    );
  }

  const isPending = order.status === ORDER_STATUSES.PENDING;
  const isPaid = order.status === ORDER_STATUSES.PAID;
  const items = order.items ?? [];
  const subtotal = Number(order.subtotal_amount ?? order.totalAmount ?? 0);
  const discount = Number(order.discount_amount ?? 0);
  const payment = latestPayment(order);
  const shippingAddress = order.shipping_address ?? null;
  const billingAddress = order.billing_address ?? null;
  const sameAddress = isSameOrderAddress(shippingAddress, billingAddress);
  const addressBlocks = [
    shippingAddress && {
      key: "shipping",
      title: sameAddress ? "Teslimat ve Fatura Adresi" : "Teslimat Adresi",
      address: shippingAddress,
    },
    billingAddress &&
      !sameAddress && {
        key: "billing",
        title: "Fatura Adresi",
        address: billingAddress,
      },
  ].filter(Boolean);

  return (
    <div className="w-full flex-1 px-4 py-6 lg:px-8">
      <Link
        className="inline-flex items-center gap-1.5 font-label-md text-label-md text-on-surface-variant transition-colors hover:text-primary"
        href="/dashboard/customer/siparislerim"
      >
        <ArrowLeft className="size-4" />
        Siparişlerim
      </Link>

      {/* Başlık */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-headline-md text-headline-md tracking-tight text-primary">
              Sipariş Detayı
            </h1>
            <OrderStatusPill status={order.status} />
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant">
            #{order.orderNo} · {formatDateTimeTr(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {(isPending ||
            (order.status === ORDER_STATUSES.FAILED && order.canRetryPayment)) && (
            <Link
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-label-lg text-label-lg font-semibold text-on-primary shadow-md transition-colors hover:bg-burgundy-light"
              href={`/odeme/${order.id}`}
            >
              <CreditCard className="size-4" />
              {isPending ? "Ödemeyi Tamamla" : "Tekrar Öde"}
            </Link>
          )}
          {order.canRestoreCart && (
            <RestoreCartButton orderId={order.id} />
          )}
        </div>
      </div>

      {ORDER_STATUS_MESSAGES[order.status] && (
        <p
          className={cn(
            "mt-5 rounded-2xl border px-5 py-3.5 font-body-md text-body-md text-on-surface",
            STATUS_PANEL_CLASSES[order.status] ??
              "border-border-delicate bg-surface-container-low"
          )}
        >
          {ORDER_STATUS_MESSAGES[order.status]}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sol: kalemler ve dosyalar */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Panel
            title={`Satın Alınanlar${items.length > 1 ? ` (${items.length})` : ""}`}
          >
            <ul className="divide-y divide-surface-container-high">
              {items.map((item) => (
                <OrderItemRow isPaid={isPaid} item={item} key={item.id} />
              ))}
            </ul>
          </Panel>

          {isPaid && downloads.length > 0 && (
            <Panel title="Dijital Dosyalarım">
              <ul className="flex flex-col gap-2">
                {downloads.map((download) => (
                  <li
                    className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-low px-4 py-3"
                    key={download.id}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-body-md text-body-md font-medium text-on-surface">
                        {download.title}
                      </p>
                      {download.product?.title && (
                        <p className="truncate font-body-sm text-body-sm text-on-surface-variant">
                          {download.product.title}
                        </p>
                      )}
                    </div>
                    <button
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-label-md text-label-md font-semibold text-on-primary transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60"
                      disabled={downloadingId != null}
                      onClick={() => handleDownload(download)}
                      type="button"
                    >
                      {downloadingId === download.id ? (
                        <LoaderCircle className="size-4 animate-spin" />
                      ) : (
                        <Download className="size-4" />
                      )}
                      {downloadingId === download.id ? "İndiriliyor..." : "İndir"}
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        {/* Sağ: özet, ödeme, sözleşmeler */}
        <div className="flex flex-col gap-6 lg:col-span-4">
          <Panel title="Sipariş Özeti">
            <div className="flex flex-col gap-2.5">
              <SummaryRow label="Ara Toplam" value={formatPrice(subtotal) ?? "—"} />
              {discount > 0 && (
                <SummaryRow
                  label={
                    order.coupon?.code
                      ? `İndirim (${order.coupon.code})`
                      : "İndirim"
                  }
                  value={`−${formatPrice(discount)}`}
                />
              )}
              <SummaryRow
                className="mt-1 border-t border-surface-container-high pt-3"
                emphasis
                label="Toplam"
                value={formatPrice(order.totalAmount) ?? "—"}
              />
            </div>
            {payment && (
              <p className="mt-4 rounded-xl bg-surface-container-low px-3 py-2 font-body-sm text-body-sm text-on-surface-variant">
                Ödeme durumu:{" "}
                <span className="font-semibold text-on-surface">
                  {PAYMENT_STATUS_LABELS[payment.status] ?? payment.status}
                </span>
              </p>
            )}
          </Panel>

          {addressBlocks.length > 0 && (
            <Panel title={addressBlocks.length > 1 ? "Adresler" : "Adres"}>
              <div className="flex flex-col gap-4">
                {addressBlocks.map((block) => (
                  <div key={block.key}>
                    <p className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
                      {block.title}
                    </p>
                    <address className="mt-1.5 flex flex-col gap-0.5 font-body-sm text-body-sm not-italic text-on-surface">
                      {addressLines(block.address).map((line, index) => (
                        <span
                          className={index === 0 ? "font-medium" : "text-on-surface-variant"}
                          key={`${block.key}-${index}`}
                        >
                          {line}
                        </span>
                      ))}
                    </address>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {contracts.length > 0 && (
            <Panel title="Sözleşmeler">
              <ul className="flex flex-col gap-2">
                {contracts.map((item) => (
                  <li
                    className="flex items-center gap-3 rounded-xl bg-surface-container-low px-3 py-2.5"
                    key={item.id}
                  >
                    <FileText className="size-4 shrink-0 text-accent-gold" />
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setOpenContractId(item.id)}
                      type="button"
                    >
                      <span className="block truncate font-body-sm text-body-sm font-medium text-on-surface hover:text-primary">
                        {formatContractTitle(
                          item.title || CONTRACT_TYPE_LABELS[item.type]
                        )}
                      </span>
                      {item.accepted_at && (
                        <span className="block font-label-sm text-label-sm text-on-surface-variant">
                          Onay: {formatDateTimeTr(item.accepted_at)}
                        </span>
                      )}
                    </button>
                    <button
                      aria-label={`${formatContractTitle(item.title)} yazdır`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-canvas-pure hover:text-primary"
                      onClick={() => printContract(item)}
                      type="button"
                    >
                      <Printer className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>

      <SiteModal
        description={[
          contract?.version ? `Sürüm ${contract.version}` : null,
          contract?.accepted_at ? `Onay: ${formatDateTimeTr(contract.accepted_at)}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || undefined}
        footer={
          contract && (
            <>
              <button
                className={siteModalSecondaryButton}
                onClick={() => setOpenContractId(null)}
                type="button"
              >
                Kapat
              </button>
              <button
                className={siteModalPrimaryButton}
                onClick={() => printContract(contract)}
                type="button"
              >
                <Printer className="size-4" />
                Yazdır
              </button>
            </>
          )
        }
        icon={FileText}
        onOpenChange={(open) => {
          if (!open) setOpenContractId(null);
        }}
        open={Boolean(contract)}
        size="xl"
        title={formatContractTitle(contract?.title)}
      >
        <ContractContent className="text-sm" content={contract?.content} />
      </SiteModal>
    </div>
  );
}
