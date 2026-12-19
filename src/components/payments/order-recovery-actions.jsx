"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BadgeCheck,
  CreditCard,
  GraduationCap,
  LoaderCircle,
  Package,
  ShoppingCart,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  notifyRestoreResult,
  useRestoreOrderToCart,
} from "@/lib/orders";
import { getQueryErrorMessage, isApiError } from "@/lib/query-errors";

function firstMessage(value) {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === "string" ? value : null;
}

/**
 * Ödeme başlatma hatasını sınıflandırır (P09-B02/B05/B10):
 * kupon, sözleşme onayı ve stok hataları ayrı ele alınır.
 */
export function describePaymentError(error) {
  const fieldErrors = isApiError(error) ? (error.errors ?? {}) : {};
  const coupon = firstMessage(fieldErrors.coupon);
  const contract = firstMessage(fieldErrors.contract_accepted);
  const quantity = firstMessage(fieldErrors.quantity);
  return {
    message: coupon ?? contract ?? quantity ?? getQueryErrorMessage(error),
    couponError: Boolean(coupon),
    contractError: contract,
    stockError: Boolean(quantity),
  };
}

/** "Ürünleri Sepete Geri Ekle": POST /v1/orders/{id}/restore-cart. */
export function RestoreCartButton({
  orderId,
  variant = "outline",
  size,
  className,
}) {
  const router = useRouter();
  const restore = useRestoreOrderToCart();

  const handleClick = () => {
    restore.mutate(orderId, {
      onSuccess: (result) => {
        notifyRestoreResult(toast, result);
        if (result.added > 0) router.push("/sepet");
      },
      onError: (error) =>
        toast.add({
          title: "Ürünler sepete eklenemedi",
          description: getQueryErrorMessage(error),
          type: "error",
        }),
    });
  };

  return (
    <Button
      className={className}
      disabled={restore.isPending}
      onClick={handleClick}
      size={size}
      type="button"
      variant={variant}
    >
      {restore.isPending ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        <ShoppingCart className="size-4" />
      )}
      Ürünleri Sepete Geri Ekle
    </Button>
  );
}

/** Ödenmiş siparişin türüne göre açıklama ve birincil sonraki adım. */
export function paidOrderInfo(items) {
  const list = items ?? [];
  const has = (type) => list.some((item) => item.itemType === type);
  const primaryType = has("APPOINTMENT")
    ? "APPOINTMENT"
    : has("COURSE")
      ? "COURSE"
      : has("SERVICE_PACKAGE")
        ? "SERVICE_PACKAGE"
        : "PRODUCT";
  const description =
    primaryType === "APPOINTMENT"
      ? "Randevunuz onaylandı. Randevu detayları SMS ve WhatsApp üzerinden size iletilecek."
      : primaryType === "COURSE"
        ? "Eğitim kaydınız onaylandı. Eğitim içerikleri hesabınıza tanımlandı."
        : primaryType === "SERVICE_PACKAGE"
          ? "Paketiniz hesabınıza eklendi. Randevu oluştururken paketinizi kullanabilirsiniz."
          : "Teşekkürler! Satın aldığınız içerikler hesabınıza tanımlandı. Dijital ürünlerin indirme bağlantıları kayıtlı e-posta adresinize de gönderilir.";
  return { primaryType, description };
}

/** Ödenmiş sipariş için birincil düğme + "Siparişlerime Git". */
export function OrderNextStep({ orderId, primaryType }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
      {primaryType === "APPOINTMENT" ? (
        <Button render={<Link href="/appointments" />}>
          <BadgeCheck className="size-4" />
          Randevularıma Git
        </Button>
      ) : primaryType === "COURSE" ? (
        <Button render={<Link href={`/egitimler/kayit-onay/${orderId}`} />}>
          <GraduationCap className="size-4" />
          Kayıt Onayım
        </Button>
      ) : primaryType === "SERVICE_PACKAGE" ? (
        <Button render={<Link href="/dashboard/customer/paketlerim" />}>
          <Package className="size-4" />
          Paketlerime Git
        </Button>
      ) : (
        <Button
          render={<Link href={`/dashboard/customer/siparislerim/${orderId}`} />}
        >
          <Package className="size-4" />
          Sipariş Detayına Git
        </Button>
      )}
      <Button
        render={<Link href="/dashboard/customer/siparislerim" />}
        variant="outline"
      >
        Siparişlerime Git
      </Button>
    </div>
  );
}

/** Başarısız siparişte "Tekrar Öde" düğmesi (aynı sipariş, yeni deneme). */
export function RetryPaymentButton({ pending, onClick, children }) {
  return (
    <Button disabled={pending} onClick={onClick} type="button">
      {pending ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        <CreditCard className="size-4" />
      )}
      {children ?? "Tekrar Öde"}
    </Button>
  );
}
