"use client";

import { useEffect, useRef, useState } from "react";
import {
  Building2,
  CircleAlert,
  LoaderCircle,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  Trash2,
  Truck,
} from "lucide-react";
import { SiteConfirmModal } from "@/components/ui/site-modal";
import { toast } from "@/components/ui/toast";
import { SiteAddressFormDialog } from "@/components/customers/site-address-form-dialog";
import { ApiError } from "@/lib/api";
import { ADDRESS_TYPES, ADDRESS_TYPE_LABELS } from "@/lib/customers";
import {
  addressLocation,
  isBillingAddress,
  isShippingAddress,
  useDeleteMyAddress,
  useMyAddressesQuery,
  useSaveMyAddress,
} from "@/lib/addresses";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { cn } from "@/lib/utils";

const FIELD_NAMES = [
  "address_type",
  "title",
  "first_name",
  "last_name",
  "company_name",
  "tax_number",
  "tax_office",
  "phone",
  "country",
  "city",
  "district",
  "address",
  "postal_code",
];

function TypeBadge({ type }) {
  const Icon =
    type === ADDRESS_TYPES.BILLING
      ? ReceiptText
      : type === ADDRESS_TYPES.BOTH
        ? Building2
        : Truck;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-blush-surface px-2.5 py-1 font-label-sm text-label-sm font-semibold text-primary">
      <Icon className="size-3.5 text-accent-gold" />
      {ADDRESS_TYPE_LABELS[type] ?? type}
    </span>
  );
}

function AddressCard({ address, onEdit, onDelete }) {
  const fullName = [address.first_name, address.last_name]
    .filter(Boolean)
    .join(" ");
  const location = addressLocation(address);
  const isCorporate = Boolean(address.company_name || address.tax_number);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border-delicate bg-canvas-pure p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <TypeBadge type={address.address_type} />
          <p className="truncate font-title-md text-title-md font-medium text-primary">
            {address.title || fullName || "Adres"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            aria-label="Adresi düzenle"
            className="flex size-9 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-blush-surface hover:text-primary"
            onClick={() => onEdit(address)}
            type="button"
          >
            <Pencil className="size-4" />
          </button>
          <button
            aria-label="Adresi sil"
            className="flex size-9 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onDelete(address)}
            type="button"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 font-body-sm text-body-sm text-on-surface-variant">
        {fullName && address.title && (
          <p className="font-medium text-on-surface">{fullName}</p>
        )}
        {address.address && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-accent-gold" />
            <span>
              {address.address}
              {location && (
                <span className="block text-on-surface-variant/80">
                  {location}
                </span>
              )}
            </span>
          </p>
        )}
        {!address.address && location && (
          <p className="flex items-center gap-2">
            <MapPin className="size-3.5 shrink-0 text-accent-gold" />
            {location}
          </p>
        )}
        {address.phone && (
          <p className="flex items-center gap-2">
            <Phone className="size-3.5 shrink-0 text-accent-gold" />
            {address.phone}
          </p>
        )}
      </div>

      {isBillingAddress(address) && (
        <div className="rounded-xl bg-surface-container-low px-3 py-2.5 font-body-sm text-body-sm">
          <p className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
            {isCorporate ? "Kurumsal Fatura" : "Bireysel Fatura"}
          </p>
          {isCorporate ? (
            <div className="mt-1 flex flex-col gap-0.5 text-on-surface">
              {address.company_name && <span>{address.company_name}</span>}
              {(address.tax_office || address.tax_number) && (
                <span className="text-on-surface-variant">
                  {[address.tax_office, address.tax_number]
                    .filter(Boolean)
                    .join(" · VKN ")}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-1 text-on-surface">{fullName || "—"}</p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Müşteri profili: teslimat ve fatura adreslerinin listelenmesi, eklenmesi,
 * düzenlenmesi ve silinmesi (backend: /api/addresses, yalnızca kendi adresleri).
 */
export function MyAddressesSection() {
  const query = useMyAddressesQuery();
  const addresses = query.data ?? [];
  const save = useSaveMyAddress();
  const remove = useDeleteMyAddress();
  const [editing, setEditing] = useState(null); // null: kapalı, {}: yeni, adres: düzenle
  const [deleting, setDeleting] = useState(null);

  const sectionRef = useRef(null);

  // Ana sayfadaki "fatura bilgileriniz eksik" bağlantısı (#adresler) için.
  useEffect(() => {
    if (window.location.hash === "#adresler") {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const hasBilling = addresses.some(isBillingAddress);
  const hasShipping = addresses.some(isShippingAddress);
  const isNew = editing && !editing.id;

  const handleSave = (values, form) => {
    save.mutate(
      { id: editing?.id ?? null, values },
      {
        onSuccess: () => {
          toast.add({
            title: isNew ? "Adres eklendi" : "Adres güncellendi",
            type: "success",
          });
          setEditing(null);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.errors) {
            for (const [field, messages] of Object.entries(error.errors)) {
              if (FIELD_NAMES.includes(field)) {
                form.setError(field, {
                  message: Array.isArray(messages) ? messages[0] : messages,
                });
              }
            }
          }
          form.setError("root", { message: getQueryErrorMessage(error) });
        },
      }
    );
  };

  const handleDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.add({ title: "Adres silindi", type: "success" });
        setDeleting(null);
      },
      onError: (error) => {
        toast.add({
          title: "Adres silinemedi",
          description: getQueryErrorMessage(error),
          type: "error",
        });
        setDeleting(null);
      },
    });
  };

  return (
    <section
      className="scroll-mt-24 rounded-2xl bg-surface-container-lowest p-6 shadow-sm sm:p-8"
      id="adresler"
      ref={sectionRef}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-surface-container-high pb-6">
        <div className="flex items-center gap-3">
          <span className="h-6 w-2.5 rounded-full bg-accent-gold" />
          <div>
            <h2 className="font-title-lg text-title-lg text-primary">
              Adres ve Fatura Bilgilerim
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Siparişlerinizde kullanılacak teslimat ve fatura adresleriniz.
            </p>
          </div>
        </div>
        <button
          className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-label-md text-label-md font-semibold text-on-primary shadow-md transition-all hover:bg-burgundy-light"
          onClick={() => setEditing({})}
          type="button"
        >
          <Plus className="size-4" />
          Yeni Adres
        </button>
      </div>

      {query.isPending && (
        <div className="flex items-center justify-center gap-2 py-10 text-on-surface-variant">
          <LoaderCircle className="size-5 animate-spin" />
          <span className="font-body-md text-body-md">
            Adresleriniz yükleniyor...
          </span>
        </div>
      )}

      {query.isError && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <CircleAlert className="size-6 text-destructive" />
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {getQueryErrorMessage(query.error)}
          </p>
          <button
            className="rounded-xl border border-border-delicate px-4 py-2 font-label-md text-label-md text-primary hover:bg-blush-surface"
            onClick={() => query.refetch()}
            type="button"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {query.isSuccess && addresses.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-delicate px-6 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-blush-surface">
            <MapPin className="size-6 text-accent-gold" />
          </div>
          <p className="font-title-md text-title-md text-primary">
            Henüz kayıtlı adresiniz yok
          </p>
          <p className="max-w-md font-body-sm text-body-sm text-on-surface-variant">
            Faturalarınızın doğru düzenlenmesi ve fiziksel ürünlerin
            gönderilebilmesi için bir fatura ve teslimat adresi ekleyin.
          </p>
        </div>
      )}

      {query.isSuccess && addresses.length > 0 && (
        <>
          {(!hasBilling || !hasShipping) && (
            <p className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 font-body-sm text-body-sm text-on-surface-variant">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              {!hasBilling
                ? "Fatura adresiniz yok. Faturanızın düzenlenebilmesi için bir fatura adresi ekleyin."
                : "Teslimat adresiniz yok. Fiziksel ürün siparişleri için bir teslimat adresi ekleyin."}
            </p>
          )}
          <div
            className={cn(
              "grid grid-cols-1 gap-4",
              addresses.length > 1 && "md:grid-cols-2"
            )}
          >
            {addresses.map((address) => (
              <AddressCard
                address={address}
                key={address.id}
                onDelete={setDeleting}
                onEdit={setEditing}
              />
            ))}
          </div>
        </>
      )}

      {editing && (
        <SiteAddressFormDialog
          description={
            isNew
              ? "Siparişlerinizde kullanılacak teslimat veya fatura adresinizi ekleyin."
              : "Adres bilgilerinizi güncelleyin."
          }
          initialValues={isNew ? null : editing}
          key={editing.id ?? "new"}
          onOpenChange={(open) => {
            if (!open && !save.isPending) setEditing(null);
          }}
          onSave={handleSave}
          open
          pending={save.isPending}
        />
      )}

      <SiteConfirmModal
        confirmLabel="Adresi Sil"
        danger
        description={`"${deleting?.title || addressLocation(deleting) || "Adres"}" silinecek. Geçmiş siparişleriniz bu işlemden etkilenmez.`}
        icon={Trash2}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        open={Boolean(deleting)}
        pending={remove.isPending}
        pendingLabel="Siliniyor..."
        title="Adresi sil"
      />
    </section>
  );
}
