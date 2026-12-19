"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CircleAlert,
  CircleCheck,
  Clock,
  Download,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { RequireAuth } from "@/components/require-auth";
import { useAuth } from "@/lib/auth-hooks";
import { api, ApiError } from "@/lib/api";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { formatAmount, formatDateTimeTr, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { marketingNavLinks } from "@/lib/marketing-nav";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import {
  ORDER_ITEM_TYPE_LABELS,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  useCreateOrderPayment,
  useOrderDownloadsQuery,
  useOrderQuery,
} from "@/lib/orders";
import {
  OrderNextStep,
  RestoreCartButton,
  RetryPaymentButton,
  describePaymentError,
  paidOrderInfo,
} from "@/components/payments/order-recovery-actions";

/** Onay callback'i için beklenen azami süre (saniye). */
const RESOLVE_TIMEOUT_SECONDS = 60;

function sanitizeFileName(value) {
  return (
    String(value ?? "dijital-dosya")
      .replace(/[\\/:*?"<>|]/g, "-")
      .trim() || "dijital-dosya"
  );
}

function ResultShell({ children }) {
  return (
    <div className="w-full flex-1 px-4 py-10">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-[2rem] border border-border-delicate bg-canvas-pure px-6 py-12 text-center shadow-[0_8px_32px_rgba(92,29,36,0.06)] sm:px-8">
        {children}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        status === ORDER_STATUSES.PAID &&
          "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        status === ORDER_STATUSES.PENDING &&
          "bg-amber-500/10 text-amber-600 dark:text-amber-400",
        status === ORDER_STATUSES.FAILED && "bg-destructive/10 text-destructive",
        (status === ORDER_STATUSES.CANCELLED ||
          status === ORDER_STATUSES.REFUNDED) &&
          "bg-muted text-muted-foreground"
      )}
    >
      {status === ORDER_STATUSES.PAID
        ? "Ödendi"
        : status === ORDER_STATUSES.PENDING
          ? "Ödeme Bekleniyor"
          : status === ORDER_STATUSES.FAILED
            ? "Başarısız"
            : status === ORDER_STATUSES.CANCELLED
              ? "İptal Edildi"
              : "İade Edildi"}
    </span>
  );
}

function OrderSummary({ order }) {
  const items = order?.items ?? [];
  return (
    <div className="mt-2 w-full rounded-2xl border border-border-delicate bg-canvas-pure p-4 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">
            {order?.orderNo ?? "—"}
          </p>
          <p className="mt-1 text-sm font-medium">
            {formatAmount(order?.totalAmount, order?.currency) ?? "—"}
          </p>
        </div>
        <StatusBadge status={order?.status} />
      </div>
      {items.length > 0 && (
        <ul className="mt-3 space-y-2.5 border-t pt-3">
          {items.map((item) => (
            <li
              className="flex items-start justify-between gap-3 text-sm"
              key={item.id}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {ORDER_ITEM_TYPE_LABELS[item.itemType] ?? item.itemType} ·{" "}
                  {item.quantity} adet
                  {item.itemType === "APPOINTMENT" && item.metadata?.start_at
                    ? ` · ${formatDateTimeTr(item.metadata.start_at)}`
                    : null}
                </p>
              </div>
              <span className="whitespace-nowrap text-sm">
                {formatPrice(item.total_price)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrderResultPage({ orderId, variant = "success" }) {
  const { token } = useAuth();
  const router = useRouter();
  // Yoklama zaman aşımına (60 sn) kadar sürer; sonra durur ve kullanıcı
  // "Durumu Yenile" ile elle yeniler.
  const [timedOut, setTimedOut] = useState(false);
  const orderQuery = useOrderQuery(orderId, {
    refetchInterval: (query) =>
      query.state.data?.status === ORDER_STATUSES.PENDING && !timedOut
        ? 3000
        : false,
  });
  const order = orderQuery.data;
  const status = order?.status ?? null;
  const [downloadingId, setDownloadingId] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState(null);
  const startPayment = useCreateOrderPayment();

  // Sayaç sayfa açılışında başlar (sipariş yüklenmesini beklemez).
  useEffect(() => {
    const timer = setTimeout(
      () => setTimedOut(true),
      RESOLVE_TIMEOUT_SECONDS * 1000
    );
    return () => clearTimeout(timer);
  }, []);

  const retryPayment = () => {
    setRetrying(true);
    setRetryError(null);
    startPayment
      .mutateAsync({ orderId })
      .then(() => router.push(`/odeme/${orderId}`))
      .catch((error) => setRetryError(describePaymentError(error).message))
      .finally(() => setRetrying(false));
  };

  const downloadsQuery = useOrderDownloadsQuery(orderId, {
    enabled: status === ORDER_STATUSES.PAID,
  });
  const downloads = downloadsQuery.data ?? [];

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

  if (orderQuery.isPending) {
    return (
      <div className="flex justify-center py-20">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (orderQuery.isError) {
    return (
      <ResultShell>
        <CircleAlert className="size-8 text-muted-foreground" />
        <p className="font-medium">Sipariş yüklenemedi</p>
        <p className="text-sm text-muted-foreground">
          {orderQuery.error instanceof ApiError && orderQuery.error.status === 403
            ? "Bu siparişi görüntüleme yetkiniz yok."
            : getQueryErrorMessage(orderQuery.error)}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" onClick={() => orderQuery.refetch()}>
            <RefreshCw className="size-4" />
            Tekrar Dene
          </Button>
          <Button render={<Link href="/dashboard/customer/siparislerim" />}>
            Siparişlerime Git
          </Button>
        </div>
      </ResultShell>
    );
  }

  if (status === ORDER_STATUSES.PAID) {
    const { primaryType, description } = paidOrderInfo(order?.items);
    return (
      <ResultShell>
        <CircleCheck className="size-14 text-emerald-600" />
        <h1 className="font-headline-sm text-headline-sm tracking-tight text-primary">
          Ödemeniz başarıyla tamamlandı
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {description}
        </p>
        <OrderSummary order={order} />

        {downloads.length > 0 && (
          <div className="w-full rounded-2xl border border-border-delicate bg-canvas-pure p-4 text-left">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              İndirilebilir Dosyalar
            </p>
            <div className="space-y-2">
              {downloads.map((download) => (
                <div
                  className="flex items-center justify-between gap-3"
                  key={download.id}
                >
                  <p className="min-w-0 truncate text-sm">{download.title}</p>
                  <Button
                    disabled={downloadingId != null}
                    onClick={() => handleDownload(download)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {downloadingId === download.id ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Download className="size-4" />
                    )}
                    İndir
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        <OrderNextStep orderId={orderId} primaryType={primaryType} />
      </ResultShell>
    );
  }

  if (status === ORDER_STATUSES.PENDING) {
    const failedVariant = variant === "failed";
    return (
      <ResultShell>
        <Clock className="size-14 text-amber-600" />
        <h1 className="font-headline-sm text-headline-sm tracking-tight text-primary">
          {failedVariant
            ? "Ödemeniz tamamlanamamış olabilir"
            : "Ödemeniz doğrulanıyor"}
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {timedOut
            ? "Ödeme onayı beklenenden uzun sürdü. Durumu yenileyebilir ya da siparişlerinizden takip edebilirsiniz."
            : failedVariant
              ? "Bankanızdan veya PayTR'dan gelen sonucu bekliyoruz. Kartınızdan tutar çekildiyse siparişiniz birkaç dakika içinde otomatik olarak onaylanır."
              : "PayTR, ödeme sonucunu sunucularımıza bildiriyor. Sonuç birkaç saniye içinde bu sayfada görünecek."}
        </p>
        <OrderSummary order={order} />
        {!timedOut && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" />
            Ödeme sonucu bekleniyor...
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {timedOut && (
            <Button
              disabled={orderQuery.isFetching}
              onClick={() => orderQuery.refetch()}
              variant="outline"
            >
              <RefreshCw
                className={cn("size-4", orderQuery.isFetching && "animate-spin")}
              />
              Durumu Yenile
            </Button>
          )}
          <Button
            render={<Link href="/dashboard/customer/siparislerim" />}
            variant={timedOut ? "default" : "outline"}
          >
            Siparişlerime Git
          </Button>
        </div>
      </ResultShell>
    );
  }

  // FAILED / CANCELLED / REFUNDED: siparişin gerçek durumuna göre.
  const failed = status === ORDER_STATUSES.FAILED;
  const refunded = status === ORDER_STATUSES.REFUNDED;
  const failedPayment = [...(order?.payments ?? [])]
    .reverse()
    .find((item) => item.status === PAYMENT_STATUSES.FAILED);

  return (
    <ResultShell>
      <CircleAlert className="size-14 text-destructive" />
      <h1 className="font-headline-sm text-headline-sm tracking-tight text-primary">
        {failed
          ? "Ödemeniz gerçekleştirilemedi"
          : refunded
            ? "Sipariş iade edildi"
            : "Sipariş iptal edildi"}
      </h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {failed
          ? (failedPayment?.failure_message ??
            "Lütfen kart bilgilerinizi kontrol edip tekrar deneyin.")
          : refunded
            ? "Bu siparişin ödemesi iade edildi. Tutarın kartınıza yansıması bankanıza göre birkaç iş günü sürebilir."
            : "Bu sipariş iptal edildiği için ödeme alınmadı."}
      </p>
      {retryError && (
        <p className="max-w-md text-sm font-medium text-destructive" role="alert">
          {retryError}
        </p>
      )}
      <OrderSummary order={order} />
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {failed && order?.canRetryPayment && (
          <RetryPaymentButton onClick={retryPayment} pending={retrying}>
            Tekrar Öde
          </RetryPaymentButton>
        )}
        {order?.canRestoreCart && (
          <RestoreCartButton
            orderId={orderId}
            variant={failed && order?.canRetryPayment ? "outline" : "default"}
          />
        )}
        {refunded && (
          <Button
            render={<Link href={`/dashboard/customer/siparislerim/${orderId}`} />}
          >
            Sipariş Detayı
          </Button>
        )}
        <Button
          render={<Link href="/dashboard/customer/siparislerim" />}
          variant="outline"
        >
          Siparişlerime Git
        </Button>
      </div>
    </ResultShell>
  );
}

export function OrderResultPageShell({ orderId, variant }) {
  return (
    <RequireAuth>
      <div className="theme-velvet flex min-h-dvh flex-col bg-canvas-cream">
        <SiteHeader links={marketingNavLinks("/odeme")} />
        <main className="w-full flex-1 pt-28">
          <OrderResultPage orderId={orderId} variant={variant} />
        </main>
        <SiteFooter />
      </div>
    </RequireAuth>
  );
}
