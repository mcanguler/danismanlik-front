"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, LoaderCircle, MapPin, Plus } from "lucide-react";
import { SiteAddressFormDialog } from "@/components/customers/site-address-form-dialog";
import { toast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { ADDRESS_TYPES } from "@/lib/customers";
import {
  addressLocation,
  isBillingAddress,
  isShippingAddress,
  useMyAddressesQuery,
  useSaveMyAddress,
} from "@/lib/addresses";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { cn } from "@/lib/utils";

function AddressOption({ address, name, checked, onSelect }) {
  const fullName = [address.first_name, address.last_name]
    .filter(Boolean)
    .join(" ");
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
        checked
          ? "border-primary bg-blush-surface/60"
          : "border-border-delicate bg-canvas-pure hover:bg-canvas-cream"
      )}
    >
      <input
        checked={checked}
        className="mt-1 size-4 shrink-0 accent-burgundy-light"
        name={name}
        onChange={() => onSelect(address.id)}
        type="radio"
      />
      <span className="min-w-0 text-sm leading-snug">
        <span className="block font-semibold text-primary">
          {address.title || fullName || "Adres"}
        </span>
        {fullName && address.title && (
          <span className="block text-foreground">{fullName}</span>
        )}
        {address.address && (
          <span className="block text-muted-foreground">{address.address}</span>
        )}
        {addressLocation(address) && (
          <span className="block text-muted-foreground">
            {addressLocation(address)}
          </span>
        )}
        {address.company_name && (
          <span className="block text-xs text-muted-foreground">
            {address.company_name}
            {address.tax_number ? ` · VKN ${address.tax_number}` : ""}
          </span>
        )}
      </span>
    </label>
  );
}

/**
 * Sepette fiziksel ürün varken teslimat (ve isteğe bağlı ayrı fatura) adresi
 * seçimi. Müşterinin profilindeki kayıtlı adresleri listeler; buradan yeni
 * adres de eklenebilir. Seçim `onChange({ shippingAddressId, billingAddressId })`
 * ile bildirilir; `billingAddressId: null` = fatura adresi teslimatla aynı.
 */
export function CheckoutAddressPicker({ onChange, error }) {
  const query = useMyAddressesQuery();
  const addresses = query.data ?? [];
  const shippingOptions = addresses.filter(isShippingAddress);
  const billingOptions = addresses.filter(isBillingAddress);
  const save = useSaveMyAddress();

  const [shippingId, setShippingId] = useState(null);
  const [separateBilling, setSeparateBilling] = useState(false);
  const [billingId, setBillingId] = useState(null);
  const [dialogType, setDialogType] = useState(null); // SHIPPING | BILLING | null

  // Seçili adres silinmiş/uygun değilse ilk uygun adres kullanılır.
  const effectiveShipping =
    shippingOptions.find((item) => item.id === shippingId) ??
    shippingOptions[0] ??
    null;
  const effectiveBilling = separateBilling
    ? (billingOptions.find((item) => item.id === billingId) ??
      billingOptions[0] ??
      null)
    : null;

  // Teslimat adresi fatura için de uygun değilse (yalnızca TESLİMAT tipi)
  // fatura adresi ayrıca seçilmelidir.
  const shippingCanBill = effectiveShipping
    ? isBillingAddress(effectiveShipping)
    : true;

  const shippingAddressId = effectiveShipping?.id ?? null;
  const billingAddressId = effectiveBilling?.id ?? null;
  const missingBilling = separateBilling && !billingAddressId;

  // Çağıran taraf her render'da yeni bir fonksiyon verebilir; seçim yalnızca
  // değiştiğinde bildirilsin diye son fonksiyon ref'te tutulur.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onChangeRef.current?.({
      shippingAddressId,
      billingAddressId,
      // Ayrı fatura istendi ama seçilmedi: ödeme butonu kilitlenir.
      ready: Boolean(shippingAddressId) && !missingBilling,
    });
  }, [shippingAddressId, billingAddressId, missingBilling]);

  const handleSave = (values, form) => {
    save.mutate(
      { id: null, values },
      {
        onSuccess: (address) => {
          toast.add({ title: "Adres eklendi", type: "success" });
          if (address?.id) {
            if (dialogType === ADDRESS_TYPES.BILLING) {
              setBillingId(address.id);
            } else {
              setShippingId(address.id);
            }
          }
          setDialogType(null);
        },
        onError: (saveError) => {
          if (saveError instanceof ApiError && saveError.errors) {
            for (const [field, messages] of Object.entries(saveError.errors)) {
              form.setError(field, {
                message: Array.isArray(messages) ? messages[0] : messages,
              });
            }
          }
          form.setError("root", { message: getQueryErrorMessage(saveError) });
        },
      }
    );
  };

  return (
    <div className="flex flex-col gap-3" id="teslimat-adresi">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
          <MapPin className="size-4 text-accent-gold" />
          Teslimat Adresi
        </p>
        {shippingOptions.length > 0 && (
          <button
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-container hover:text-primary"
            onClick={() => setDialogType(ADDRESS_TYPES.SHIPPING)}
            type="button"
          >
            <Plus className="size-3.5" />
            Yeni adres
          </button>
        )}
      </div>

      {query.isPending && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Adresleriniz yükleniyor...
        </div>
      )}

      {query.isError && (
        <p className="text-xs text-destructive">
          {getQueryErrorMessage(query.error)}{" "}
          <button
            className="font-semibold underline"
            onClick={() => query.refetch()}
            type="button"
          >
            Tekrar dene
          </button>
        </p>
      )}

      {query.isSuccess && shippingOptions.length === 0 && (
        <button
          className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-border-delicate px-4 py-5 text-center transition-colors hover:border-primary/40 hover:bg-canvas-cream"
          onClick={() => setDialogType(ADDRESS_TYPES.SHIPPING)}
          type="button"
        >
          <Plus className="size-5 text-primary-container" />
          <span className="text-sm font-semibold text-primary">
            Teslimat adresi ekle
          </span>
          <span className="text-xs text-muted-foreground">
            Fiziksel ürünlerin gönderimi için gereklidir.
          </span>
        </button>
      )}

      {shippingOptions.length > 0 && (
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {shippingOptions.map((address) => (
            <AddressOption
              address={address}
              checked={address.id === shippingAddressId}
              key={address.id}
              name="shipping_address"
              onSelect={setShippingId}
            />
          ))}
        </div>
      )}

      {effectiveShipping && (
        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
          <input
            checked={!separateBilling}
            className="mt-0.5 size-4 shrink-0 rounded accent-burgundy-light"
            onChange={(event) => setSeparateBilling(!event.target.checked)}
            type="checkbox"
          />
          <span>
            Fatura adresim teslimat adresiyle aynı
            {!separateBilling && !shippingCanBill && (
              <span className="block text-xs text-muted-foreground">
                Fatura bu adrese, ad-soyad ile bireysel olarak düzenlenir.
              </span>
            )}
          </span>
        </label>
      )}

      {separateBilling && (
        <div className="flex flex-col gap-2 rounded-xl bg-canvas-cream p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-primary">Fatura Adresi</p>
            <button
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-container hover:text-primary"
              onClick={() => setDialogType(ADDRESS_TYPES.BILLING)}
              type="button"
            >
              <Plus className="size-3.5" />
              Yeni fatura adresi
            </button>
          </div>
          {billingOptions.length === 0 ? (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
              Kayıtlı fatura adresiniz yok. Yukarıdan yeni bir fatura adresi
              ekleyin.
            </p>
          ) : (
            billingOptions.map((address) => (
              <AddressOption
                address={address}
                checked={address.id === billingAddressId}
                key={address.id}
                name="billing_address"
                onSelect={setBillingId}
              />
            ))
          )}
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <CircleAlert className="size-3.5 shrink-0" />
          {error}
        </p>
      )}

      <Link
        className="self-start text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline"
        href="/dashboard/customer/profil#adresler"
      >
        Adreslerimi yönet
      </Link>

      {dialogType && (
        <SiteAddressFormDialog
          description={
            dialogType === ADDRESS_TYPES.BILLING
              ? "Siparişinizin faturalanacağı adresi ekleyin."
              : "Siparişinizin gönderileceği adresi ekleyin."
          }
          defaultType={
            dialogType === ADDRESS_TYPES.BILLING
              ? ADDRESS_TYPES.BILLING
              : ADDRESS_TYPES.BOTH
          }
          initialValues={null}
          key={dialogType}
          onOpenChange={(open) => {
            if (!open && !save.isPending) setDialogType(null);
          }}
          onSave={handleSave}
          open
          pending={save.isPending}
        />
      )}
    </div>
  );
}
