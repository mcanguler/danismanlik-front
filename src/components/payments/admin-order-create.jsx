"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CircleAlert,
  CreditCard,
  GraduationCap,
  Layers,
  LoaderCircle,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchCombobox } from "@/components/ui/search-combobox";
import { toast } from "@/components/ui/toast";
import { QuickCustomerDialog } from "@/components/customers/quick-customer-dialog";
import { AddressFormDialog } from "@/components/customers/address-form-dialog";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUSES, useAdminCreateOrder } from "@/lib/orders";
import {
  PRODUCT_FIELD_TYPES,
  PRODUCT_TYPES,
  minQuantityLimit,
  productQuantityCap,
  useAdminProductQuery,
  useAdminProductsQuery,
} from "@/lib/products";
import { usePublicCoursesQuery } from "@/lib/courses";
import {
  ADDRESS_TYPES,
  useCreateCustomerAddress,
  useCustomersQuery,
} from "@/lib/customers";
import { usePublicServicePackagesQuery } from "@/lib/service-packages";
import {
  addressLocation,
  isBillingAddress,
  isShippingAddress,
  toAddressPayload,
} from "@/lib/addresses";
import { cn } from "@/lib/utils";

const ITEM_TYPES = {
  PRODUCT: "PRODUCT",
  COURSE: "COURSE",
  SERVICE_PACKAGE: "SERVICE_PACKAGE",
};

const ITEM_TABS = [
  { type: ITEM_TYPES.PRODUCT, label: "Ürün", icon: Package },
  { type: ITEM_TYPES.COURSE, label: "Eğitim", icon: GraduationCap },
  { type: ITEM_TYPES.SERVICE_PACKAGE, label: "Seans Paketi", icon: Layers },
];

const ITEM_TYPE_ICONS = {
  [ITEM_TYPES.PRODUCT]: Package,
  [ITEM_TYPES.COURSE]: GraduationCap,
  [ITEM_TYPES.SERVICE_PACKAGE]: Layers,
};

const OPTION_FIELD_TYPES = [
  PRODUCT_FIELD_TYPES.SELECT,
  PRODUCT_FIELD_TYPES.RADIO,
  PRODUCT_FIELD_TYPES.CHECKBOX,
];

const selectClassName =
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

function lower(value) {
  return String(value ?? "").toLocaleLowerCase("tr-TR");
}

function getErrorMessage(error) {
  if (error instanceof ApiError) {
    const fieldMessage = Object.values(error.errors ?? {})
      .flat()
      .find(Boolean);
    return fieldMessage ?? error.message;
  }
  return "Beklenmeyen bir hata oluştu";
}

let lineCounter = 0;
function newLine(type, ref) {
  lineCounter += 1;
  return {
    key: `line-${lineCounter}`,
    item_type: type,
    item_id: ref.id,
    // Liste verisinden gelen özet (detay yüklenmeden fiyat/tip için).
    summary: ref,
    variation_id: "",
    quantity: 1,
    selected_options: {},
  };
}

function variationLabel(variation) {
  const options = (variation.options ?? []).map((option) => option.label);
  return options.length > 0 ? options.join(" / ") : variation.sku || `#${variation.id}`;
}

/** Varyasyonun seçeneklerini backend'in beklediği selected_options biçimine çevirir. */
function variationSelections(product, variation) {
  const fieldsById = new Map((product?.fields ?? []).map((field) => [String(field.id), field]));
  const selections = {};
  for (const option of variation?.options ?? []) {
    const field = fieldsById.get(String(option.product_field_id));
    if (!field) continue;
    if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
      selections[field.key] = [...(selections[field.key] ?? []), String(option.id)];
    } else {
      selections[field.key] = String(option.id);
    }
  }
  return selections;
}

/* ------------------------------------------------------------------ */
/* Ürün özel alanları                                                  */
/* ------------------------------------------------------------------ */

function FieldInput({ field, value, onChange, inputId }) {
  if (field.type === PRODUCT_FIELD_TYPES.INPUT) {
    return (
      <Input
        id={inputId}
        maxLength={500}
        onChange={(event) => onChange(event.target.value)}
        placeholder={field.is_required ? "Zorunlu alan" : "Opsiyonel"}
        type="text"
        value={value ?? ""}
      />
    );
  }

  if (field.type === PRODUCT_FIELD_TYPES.SELECT) {
    return (
      <select
        className={selectClassName}
        id={inputId}
        onChange={(event) => onChange(event.target.value)}
        value={value ?? ""}
      >
        <option value="">Seçin</option>
        {(field.options ?? []).map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  const multiple = field.type === PRODUCT_FIELD_TYPES.CHECKBOX;
  const current = multiple ? (Array.isArray(value) ? value : []) : value ?? "";

  return (
    <div className="flex flex-wrap gap-2" id={inputId}>
      {(field.options ?? []).map((option) => {
        const id = String(option.id);
        const selected = multiple ? current.includes(id) : current === id;
        return (
          <button
            aria-pressed={selected}
            className={cn(
              "inline-flex items-center rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input hover:bg-accent"
            )}
            key={option.id}
            onClick={() => {
              if (multiple) {
                onChange(selected ? current.filter((item) => item !== id) : [...current, id]);
              } else {
                onChange(selected ? "" : id);
              }
            }}
            type="button"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Adet                                                                */
/* ------------------------------------------------------------------ */

function QuantityStepper({ value, max, onChange, disabled, fixedLabel }) {
  if (fixedLabel) {
    return (
      <span className="rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground">
        {fixedLabel}
      </span>
    );
  }
  const atMax = max != null && value >= max;
  return (
    <div className="inline-flex items-center rounded-lg border">
      <button
        aria-label="Azalt"
        className="flex size-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        type="button"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-10 text-center text-sm font-medium tabular-nums">{value}</span>
      <button
        aria-label="Artır"
        className="flex size-9 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        disabled={disabled || atMax}
        onClick={() => onChange(value + 1)}
        type="button"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Kalemler                                                            */
/* ------------------------------------------------------------------ */

function LineShell({ line, title, subtitle, price, children, actions, onRemove, warning }) {
  const Icon = ITEM_TYPE_ICONS[line.item_type] ?? Package;
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blush-surface text-primary-container">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{title}</p>
              {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {price != null && (
                <span className="text-sm font-semibold tabular-nums">{formatPrice(price)}</span>
              )}
              <Button
                aria-label="Kalemi kaldır"
                onClick={onRemove}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          </div>
          {children && <div className="mt-3 flex flex-col gap-3">{children}</div>}
          {warning && (
            <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              {warning}
            </p>
          )}
          {actions && <div className="mt-3 flex items-center justify-between gap-3">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

function ProductLine({ line, onChange, onRemove, onResolved }) {
  const detailQuery = useAdminProductQuery(line.item_id);
  const product = detailQuery.data ?? null;
  const summary = line.summary;
  const isDigital = (product ?? summary)?.type === PRODUCT_TYPES.DIGITAL;

  const variations = (product?.variations ?? []).filter((item) => item.is_active !== false);
  const hasVariations = !isDigital && variations.length > 0;
  const variation = hasVariations
    ? variations.find((item) => String(item.id) === String(line.variation_id)) ?? null
    : null;

  // Varyasyonu belirleyen alanlar varyasyon seçimiyle dolar; kalanlar elle girilir.
  const variationFieldIds = new Set(
    variations.flatMap((item) => (item.options ?? []).map((option) => String(option.product_field_id)))
  );
  const freeFields = (product?.fields ?? []).filter(
    (field) => !(hasVariations && variationFieldIds.has(String(field.id)))
  );

  const stockCap = product ? productQuantityCap({ product, variation }) : null;
  const purchaseCap =
    product?.max_purchase_quantity == null ? null : Number(product.max_purchase_quantity);
  const maxQuantity = isDigital ? 1 : minQuantityLimit(stockCap, purchaseCap);
  const unitPrice = variation?.effective_price ?? product?.effective_price ?? summary?.effective_price;
  const outOfStock = !isDigital && product && (!hasVariations || variation) && stockCap === 0;

  const missingRequired = freeFields.some((field) => {
    if (!field.is_required) return false;
    const value = line.selected_options[field.key];
    return Array.isArray(value) ? value.length === 0 : !String(value ?? "").trim();
  });

  const problem = !product
    ? null
    : product.is_active === false
      ? "Bu ürün pasif; sipariş oluşturulamaz."
      : hasVariations && !variation
        ? "Varyasyon seçin."
        : outOfStock
          ? "Seçilen ürün / varyasyon stokta yok."
          : missingRequired
            ? "Zorunlu alanları doldurun."
            : null;

  // Üst bileşene doğrulama, adres ihtiyacı ve fiyat bilgisi.
  const ready = Boolean(product) && !problem;
  const physical = (product ?? summary)?.type === PRODUCT_TYPES.PHYSICAL;
  useEffect(() => {
    onResolved(line.key, { ready, physical, unitPrice: unitPrice ?? null });
  }, [line.key, ready, physical, unitPrice, onResolved]);

  const subtitleParts = [
    isDigital ? "Dijital ürün" : "Fiziksel ürün",
    !isDigital && stockCap != null && (hasVariations ? variation : true)
      ? `Stok: ${stockCap}`
      : null,
    purchaseCap != null ? `Kişi başı en fazla ${purchaseCap}` : null,
  ].filter(Boolean);

  return (
    <LineShell
      actions={
        <>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Adet</span>
            <QuantityStepper
              disabled={!product}
              fixedLabel={isDigital ? "Dijital ürün: 1 adet" : null}
              max={maxQuantity}
              onChange={(quantity) => onChange(line.key, { quantity })}
              value={line.quantity}
            />
            {maxQuantity != null && !isDigital && line.quantity >= maxQuantity && (
              <span className="text-xs text-muted-foreground">Üst sınır</span>
            )}
          </div>
          {unitPrice != null && line.quantity > 1 && (
            <span className="text-xs text-muted-foreground">
              {line.quantity} × {formatPrice(unitPrice)}
            </span>
          )}
        </>
      }
      line={line}
      onRemove={() => onRemove(line.key)}
      price={unitPrice != null ? Number(unitPrice) * line.quantity : null}
      subtitle={subtitleParts.join(" · ")}
      title={product?.title ?? summary?.title}
      warning={problem}
    >
      {detailQuery.isPending && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" />
          Ürün seçenekleri yükleniyor...
        </p>
      )}
      {detailQuery.isError && (
        <p className="text-xs text-destructive">Ürün bilgisi yüklenemedi.</p>
      )}

      {hasVariations && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${line.key}_variation`}>Varyasyon *</Label>
          <select
            className={selectClassName}
            id={`${line.key}_variation`}
            onChange={(event) => {
              const next = variations.find((item) => String(item.id) === event.target.value) ?? null;
              const cap = next ? productQuantityCap({ product, variation: next }) : null;
              const limit = minQuantityLimit(cap, purchaseCap);
              onChange(line.key, {
                variation_id: event.target.value,
                selected_options: {
                  ...Object.fromEntries(
                    Object.entries(line.selected_options).filter(([key]) =>
                      freeFields.some((field) => field.key === key)
                    )
                  ),
                  ...variationSelections(product, next),
                },
                quantity: limit != null ? Math.max(1, Math.min(line.quantity, limit)) : line.quantity,
              });
            }}
            value={line.variation_id}
          >
            <option value="">Varyasyon seçin</option>
            {variations.map((item) => {
              const stock = productQuantityCap({ product, variation: item });
              return (
                <option disabled={stock === 0} key={item.id} value={item.id}>
                  {variationLabel(item)} · {formatPrice(item.effective_price)}
                  {stock === 0 ? " · Stokta yok" : stock != null ? ` · Stok ${stock}` : ""}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {freeFields.map((field) => (
        <div className="flex flex-col gap-1.5" key={field.id}>
          <Label htmlFor={`${line.key}_${field.key}`}>
            {field.name}
            {field.is_required && <span className="text-destructive"> *</span>}
          </Label>
          <FieldInput
            field={field}
            inputId={`${line.key}_${field.key}`}
            onChange={(value) =>
              onChange(line.key, {
                selected_options: { ...line.selected_options, [field.key]: value },
              })
            }
            value={line.selected_options[field.key]}
          />
        </div>
      ))}
    </LineShell>
  );
}

function SimpleLine({ line, onRemove, onResolved }) {
  const summary = line.summary;
  const price = line.item_type === ITEM_TYPES.COURSE ? summary.effective_price : summary.price;
  useEffect(() => {
    onResolved(line.key, { ready: true, physical: false, unitPrice: price ?? null });
  }, [line.key, price, onResolved]);
  return (
    <LineShell
      line={line}
      onRemove={() => onRemove(line.key)}
      price={price}
      subtitle={
        line.item_type === ITEM_TYPES.COURSE
          ? "Eğitim · ödeme onaylanınca erişim tanımlanır"
          : "Seans paketi · ödeme onaylanınca müşteriye tanımlanır"
      }
      title={summary.title ?? summary.name}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Ana bileşen                                                         */
/* ------------------------------------------------------------------ */

function customerMatches(customer, query) {
  const digits = query.replace(/\D/g, "");
  return (
    lower(customer.name).includes(query) ||
    lower(customer.email).includes(query) ||
    (digits.length >= 3 && String(customer.phone ?? "").replace(/\D/g, "").includes(digits))
  );
}

function AddressRadio({ address, name, checked, onSelect }) {
  const fullName = [address.first_name, address.last_name].filter(Boolean).join(" ");
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition-colors",
        checked ? "border-primary bg-primary/5" : "hover:bg-accent/50"
      )}
    >
      <input
        checked={checked}
        className="mt-0.5 size-4 accent-primary"
        name={name}
        onChange={() => onSelect(address.id)}
        type="radio"
      />
      <span className="min-w-0">
        <span className="block font-medium">{address.title || fullName || "Adres"}</span>
        <span className="block text-xs text-muted-foreground">
          {[address.address, addressLocation(address)].filter(Boolean).join(" · ") || "—"}
        </span>
      </span>
    </label>
  );
}

export function AdminOrderCreate({ initialCustomerId = null }) {
  const router = useRouter();
  const createOrder = useAdminCreateOrder();

  const customersQuery = useCustomersQuery();
  const productsQuery = useAdminProductsQuery({ per_page: 200, is_active: 1 });
  const coursesQuery = usePublicCoursesQuery();
  const packagesQuery = usePublicServicePackagesQuery();

  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [createdCustomer, setCreatedCustomer] = useState(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [lines, setLines] = useState([]);
  const [tab, setTab] = useState(ITEM_TYPES.PRODUCT);
  const [status, setStatus] = useState(ORDER_STATUSES.PENDING);
  const [shippingId, setShippingId] = useState(null);
  const [separateBilling, setSeparateBilling] = useState(false);
  const [billingId, setBillingId] = useState(null);
  // Müşteriye bu sayfadan adres ekleme: "SHIPPING" | "BILLING" | null
  const [addressDialog, setAddressDialog] = useState(null);
  const createAddress = useCreateCustomerAddress();
  // Bu sayfada eklenen adresler (müşteri listesi yenilenene kadar da görünsün).
  const [addedAddresses, setAddedAddresses] = useState([]);
  const [error, setError] = useState("");

  const customers = customersQuery.data ?? [];
  const baseCustomer =
    customers.find((item) => item.id === customerId) ??
    (createdCustomer?.id === customerId ? createdCustomer : null);
  const customer = baseCustomer
    ? {
        ...baseCustomer,
        addresses: [
          ...(baseCustomer.addresses ?? []),
          ...addedAddresses.filter(
            (added) =>
              added.user_id === baseCustomer.id &&
              !(baseCustomer.addresses ?? []).some((item) => item.id === added.id)
          ),
        ],
      }
    : null;

  // Satırların bildirdiği durum: { [key]: { ready, physical, unitPrice } }.
  const [resolved, setResolved] = useState({});
  const reportLine = useCallback((key, info) => {
    setResolved((current) => {
      const previous = current[key];
      if (
        previous &&
        previous.ready === info.ready &&
        previous.physical === info.physical &&
        previous.unitPrice === info.unitPrice
      ) {
        return current;
      }
      return { ...current, [key]: info };
    });
  }, []);

  const updateLine = (key, changes) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...changes } : line)));
  const removeLine = (key) => {
    setLines((current) => current.filter((line) => line.key !== key));
    setResolved((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const isInOrder = (type, id) =>
    lines.some((line) => line.item_type === type && String(line.item_id) === String(id));

  const addLine = (type, ref) => {
    setError("");
    // Eğitim, paket ve dijital ürün siparişte yalnızca bir kez yer alabilir.
    if (isInOrder(type, ref.id) && (type !== ITEM_TYPES.PRODUCT || ref.type === PRODUCT_TYPES.DIGITAL)) {
      toast.add({ title: "Bu kalem zaten siparişte", type: "info" });
      return;
    }
    setLines((current) => [...current, newLine(type, ref)]);
  };

  const products = (productsQuery.data?.items ?? []).filter((item) => item.is_active !== false);
  const courses = (coursesQuery.data ?? []).filter((item) => item.is_active !== false);
  const packages = (packagesQuery.data ?? []).filter((item) => item.is_active !== false);

  const catalog = {
    [ITEM_TYPES.PRODUCT]: { items: products, loading: productsQuery.isPending },
    [ITEM_TYPES.COURSE]: { items: courses, loading: coursesQuery.isPending },
    [ITEM_TYPES.SERVICE_PACKAGE]: { items: packages, loading: packagesQuery.isPending },
  };

  const shippingOptions = (customer?.addresses ?? []).filter(isShippingAddress);
  const billingOptions = (customer?.addresses ?? []).filter(isBillingAddress);
  const effectiveShipping =
    shippingOptions.find((item) => item.id === shippingId) ?? shippingOptions[0] ?? null;
  const effectiveBilling = separateBilling
    ? billingOptions.find((item) => item.id === billingId) ?? billingOptions[0] ?? null
    : null;

  // Fiziksel ürün varsa teslimat adresi zorunlu (backend ile aynı kural).
  const needsShipping = lines.some(
    (line) =>
      line.item_type === ITEM_TYPES.PRODUCT &&
      (resolved[line.key]?.physical ?? line.summary?.type === PRODUCT_TYPES.PHYSICAL)
  );

  const handleSaveAddress = (values, form) => {
    if (!customer) return;
    const purpose = addressDialog;
    createAddress.mutate(
      { customerId: customer.id, payload: toAddressPayload(values) },
      {
        onSuccess: (address) => {
          setAddedAddresses((current) => [...current, address]);
          if (purpose === "BILLING") {
            setSeparateBilling(true);
            setBillingId(address.id);
          } else {
            setShippingId(address.id);
          }
          setAddressDialog(null);
          setError("");
          toast.add({ title: "Adres müşteriye eklendi", type: "success" });
        },
        onError: (saveError) => {
          if (saveError instanceof ApiError && saveError.errors) {
            for (const [field, messages] of Object.entries(saveError.errors)) {
              form.setError(field, {
                message: Array.isArray(messages) ? messages[0] : messages,
              });
            }
          }
          form.setError("root", { message: getErrorMessage(saveError) });
        },
      }
    );
  };

  const selectCustomer = (item) => {
    setCustomerId(item.id);
    setShippingId(null);
    setBillingId(null);
    setSeparateBilling(false);
    setError("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    const blocking = lines.find((line) => !resolved[line.key]?.ready);

    if (!customer) return setError("Müşteri seçin veya yeni müşteri ekleyin.");
    if (lines.length === 0) return setError("Siparişe en az bir kalem ekleyin.");
    if (blocking) return setError("Kalemlerdeki uyarıları giderin (varyasyon, stok veya zorunlu alanlar).");
    if (needsShipping && !effectiveShipping) {
      return setError("Fiziksel ürün için müşterinin teslimat adresi gerekli.");
    }
    if (needsShipping && separateBilling && !effectiveBilling) {
      return setError("Fatura adresi seçin veya teslimat adresiyle aynı olmasını işaretleyin.");
    }

    const payload = {
      user_id: Number(customer.id),
      status,
      ...(needsShipping
        ? {
            shipping_address_id: effectiveShipping.id,
            ...(effectiveBilling ? { billing_address_id: effectiveBilling.id } : {}),
          }
        : {}),
      items: lines.map((line) => {
        if (line.item_type !== ITEM_TYPES.PRODUCT) {
          return { item_type: line.item_type, item_id: Number(line.item_id), quantity: 1 };
        }
        const selectedOptions = {};
        for (const [key, value] of Object.entries(line.selected_options)) {
          if (Array.isArray(value)) {
            if (value.length > 0) selectedOptions[key] = value.map((entry) => Number(entry));
          } else if (value != null && String(value).trim() !== "") {
            selectedOptions[key] = String(value).trim();
          }
        }
        return {
          item_type: ITEM_TYPES.PRODUCT,
          item_id: Number(line.item_id),
          variation_id: line.variation_id ? Number(line.variation_id) : null,
          quantity: line.quantity,
          ...(Object.keys(selectedOptions).length > 0 ? { selected_options: selectedOptions } : {}),
        };
      }),
    };

    createOrder.mutate(payload, {
      onSuccess: (order) => {
        toast.add({ title: "Sipariş oluşturuldu", type: "success" });
        router.push(`/dashboard/admin/siparisler/${order.id}`);
      },
      onError: (mutationError) => setError(getErrorMessage(mutationError)),
    });
  };

  const estimatedTotal = lines.reduce((total, line) => {
    const fallback =
      line.item_type === ITEM_TYPES.SERVICE_PACKAGE
        ? line.summary?.price
        : line.summary?.effective_price;
    const price = resolved[line.key]?.unitPrice ?? fallback;
    return total + Number(price ?? 0) * (line.quantity ?? 1);
  }, 0);

  const activeCatalog = catalog[tab];

  return (
    <div className="w-full flex-1 px-4 py-6">
      <Link
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        href="/dashboard/admin/siparisler"
      >
        <ArrowLeft className="size-4" />
        Siparişler
      </Link>
      <div className="mt-2 mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Yeni Sipariş</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Müşteri adına sipariş oluşturun. Fiyat, stok ve adet kuralları mağazadakiyle aynıdır;
          tutarlar sunucuda kesinleşir.
        </p>
      </div>

      <form className="grid grid-cols-1 gap-6 lg:grid-cols-12" noValidate onSubmit={handleSubmit}>
        <div className="flex flex-col gap-6 lg:col-span-8">
          {/* 1. Müşteri */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                  1
                </span>
                Müşteri
              </CardTitle>
            </CardHeader>
            <CardContent>
              {customer ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UserRound className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{customer.name}</p>
                      <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                        {customer.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3" />
                            {customer.phone}
                          </span>
                        )}
                        {customer.email && <span>{customer.email}</span>}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {(customer.addresses ?? []).length} adres
                        </span>
                      </p>
                      {!customer.is_active && (
                        <p className="mt-1 text-xs text-amber-600">Bu müşteri pasif durumda.</p>
                      )}
                    </div>
                  </div>
                  <Button onClick={() => setCustomerId(null)} size="sm" type="button" variant="outline">
                    <X className="size-4" />
                    Değiştir
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <SearchCombobox
                    className="flex-1"
                    emptyText="Müşteri bulunamadı. Yeni müşteri ekleyebilirsiniz."
                    footer={
                      <button
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-accent"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setQuickOpen(true);
                        }}
                        type="button"
                      >
                        <UserPlus className="size-4" />
                        Yeni müşteri ekle
                      </button>
                    }
                    getKey={(item) => item.id}
                    items={customers}
                    loading={customersQuery.isPending}
                    matches={customerMatches}
                    onSelect={selectCustomer}
                    placeholder="Ad, telefon veya e-posta ile müşteri ara..."
                    renderItem={(item) => (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[item.phone, item.email].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        {!item.is_active && (
                          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                            Pasif
                          </span>
                        )}
                      </div>
                    )}
                  />
                  <Button className="h-10" onClick={() => setQuickOpen(true)} type="button" variant="outline">
                    <UserPlus className="size-4" />
                    Yeni Müşteri
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. Kalemler */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                  2
                </span>
                Sipariş Kalemleri
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-xl border border-dashed p-3">
                <div className="flex flex-wrap gap-1.5" role="tablist">
                  {ITEM_TABS.map((item) => (
                    <button
                      aria-selected={tab === item.type}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors",
                        tab === item.type
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      )}
                      key={item.type}
                      onClick={() => setTab(item.type)}
                      role="tab"
                      type="button"
                    >
                      <item.icon className="size-4" />
                      {item.label}
                    </button>
                  ))}
                </div>
                <SearchCombobox
                  emptyText="Eşleşen kayıt yok"
                  getKey={(item) => `${tab}-${item.id}`}
                  isDisabled={(item) =>
                    isInOrder(tab, item.id) &&
                    (tab !== ITEM_TYPES.PRODUCT || item.type === PRODUCT_TYPES.DIGITAL)
                  }
                  items={activeCatalog.items}
                  key={tab}
                  loading={activeCatalog.loading}
                  matches={(item, query) =>
                    lower(item.title ?? item.name).includes(query) || lower(item.sku).includes(query)
                  }
                  onSelect={(item) => addLine(tab, item)}
                  placeholder={
                    tab === ITEM_TYPES.PRODUCT
                      ? "Ürün ara ve ekle..."
                      : tab === ITEM_TYPES.COURSE
                        ? "Eğitim ara ve ekle..."
                        : "Seans paketi ara ve ekle..."
                  }
                  renderItem={(item) => {
                    const price =
                      tab === ITEM_TYPES.SERVICE_PACKAGE ? item.price : item.effective_price;
                    const digital = item.type === PRODUCT_TYPES.DIGITAL;
                    return (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.title ?? item.name}</p>
                          {tab === ITEM_TYPES.PRODUCT && (
                            <p className="text-xs text-muted-foreground">
                              {digital ? "Dijital" : `Fiziksel · Stok ${item.stock ?? 0}`}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-medium">{formatPrice(price)}</span>
                      </div>
                    );
                  }}
                />
              </div>

              {lines.length === 0 ? (
                <p className="rounded-xl bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
                  Henüz kalem eklenmedi. Yukarıdan ürün, eğitim veya seans paketi arayıp ekleyin.
                </p>
              ) : (
                lines.map((line) =>
                  line.item_type === ITEM_TYPES.PRODUCT ? (
                    <ProductLine
                      key={line.key}
                      line={line}
                      onChange={updateLine}
                      onRemove={removeLine}
                      onResolved={reportLine}
                    />
                  ) : (
                    <SimpleLine key={line.key} line={line} onRemove={removeLine} onResolved={reportLine} />
                  )
                )
              )}
            </CardContent>
          </Card>

          {/* 3. Adres (yalnızca fiziksel ürün varsa) */}
          {needsShipping && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                    3
                  </span>
                  Teslimat Adresi
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {!customer ? (
                  <p className="text-sm text-muted-foreground">Önce müşteri seçin.</p>
                ) : shippingOptions.length === 0 ? (
                  <button
                    className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-amber-500/40 bg-amber-500/5 px-4 py-6 text-center transition-colors hover:bg-amber-500/10"
                    onClick={() => setAddressDialog("SHIPPING")}
                    type="button"
                  >
                    <MapPin className="size-5 text-amber-600" />
                    <span className="text-sm font-semibold">Teslimat adresi ekle</span>
                    <span className="text-xs text-muted-foreground">
                      Müşterinin kayıtlı teslimat adresi yok. Eklenen adres müşterinin hesabına
                      kaydedilir.
                    </span>
                  </button>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        Müşterinin kayıtlı adresleri
                      </span>
                      <Button
                        onClick={() => setAddressDialog("SHIPPING")}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <Plus className="size-4" />
                        Yeni adres
                      </Button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {shippingOptions.map((address) => (
                        <AddressRadio
                          address={address}
                          checked={address.id === effectiveShipping?.id}
                          key={address.id}
                          name="admin_shipping"
                          onSelect={setShippingId}
                        />
                      ))}
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        checked={!separateBilling}
                        className="size-4 accent-primary"
                        onChange={(event) => setSeparateBilling(!event.target.checked)}
                        type="checkbox"
                      />
                      Fatura adresi teslimat adresiyle aynı
                    </label>
                    {separateBilling &&
                      (billingOptions.length === 0 ? (
                        <button
                          className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-4 text-sm font-medium text-primary hover:bg-accent/50"
                          onClick={() => setAddressDialog("BILLING")}
                          type="button"
                        >
                          <Plus className="size-4" />
                          Fatura adresi ekle
                        </button>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {billingOptions.map((address) => (
                            <AddressRadio
                              address={address}
                              checked={address.id === effectiveBilling?.id}
                              key={address.id}
                              name="admin_billing"
                              onSelect={setBillingId}
                            />
                          ))}
                        </div>
                      ))}
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Özet */}
        <aside className="lg:col-span-4">
          <div className="flex flex-col gap-4 lg:sticky lg:top-20">
            <Card>
              <CardHeader>
                <CardTitle>Özet</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Müşteri</span>
                    <span className="truncate text-right font-medium">{customer?.name ?? "—"}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Kalem</span>
                    <span className="font-medium">{lines.length}</span>
                  </div>
                  <div className="flex items-end justify-between gap-3 border-t pt-3">
                    <span className="text-muted-foreground">Tahmini toplam</span>
                    <span className="text-lg font-semibold tabular-nums">{formatPrice(estimatedTotal)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Varyasyon farkları ve indirimler sunucuda hesaplanır.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">Ödeme durumu</span>
                  {[
                    {
                      value: ORDER_STATUSES.PENDING,
                      icon: CreditCard,
                      title: "Ödeme bekleniyor",
                      text: "Müşteri, Siparişlerim sayfasından online öder.",
                    },
                    {
                      value: ORDER_STATUSES.PAID,
                      icon: Wallet,
                      title: "Ödendi",
                      text: "Elden / havale alındı; erişimler ve stok hemen işlenir.",
                    },
                  ].map((option) => (
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                        status === option.value ? "border-primary bg-primary/5" : "hover:bg-accent/50"
                      )}
                      key={option.value}
                    >
                      <input
                        checked={status === option.value}
                        className="mt-1 size-4 accent-primary"
                        name="order_status"
                        onChange={() => setStatus(option.value)}
                        type="radio"
                      />
                      <span>
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          <option.icon className="size-4 text-muted-foreground" />
                          {option.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">{option.text}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {error && (
                  <p className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" />
                    {error}
                  </p>
                )}

                <Button
                  className="h-11 w-full"
                  disabled={createOrder.isPending || !customer || lines.length === 0}
                  type="submit"
                >
                  {createOrder.isPending && <LoaderCircle className="size-4 animate-spin" />}
                  {createOrder.isPending ? "Oluşturuluyor..." : "Siparişi Oluştur"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </aside>
      </form>

      {addressDialog && customer && (
        <AddressFormDialog
          defaultType={addressDialog === "BILLING" ? ADDRESS_TYPES.BILLING : ADDRESS_TYPES.BOTH}
          description={
            customer.name +
            " için " +
            (addressDialog === "BILLING" ? "fatura" : "teslimat") +
            " adresi ekleyin. Adres müşterinin hesabına kaydedilir."
          }
          initialValues={null}
          key={addressDialog}
          onOpenChange={(open) => {
            if (!open && !createAddress.isPending) setAddressDialog(null);
          }}
          onSave={handleSaveAddress}
          open
          pending={createAddress.isPending}
        />
      )}

      {quickOpen && (
        <QuickCustomerDialog
          onCreated={(created) => {
            setCreatedCustomer(created);
            selectCustomer(created);
            setQuickOpen(false);
            toast.add({ title: "Müşteri eklendi", description: created.name, type: "success" });
          }}
          onOpenChange={setQuickOpen}
          open
        />
      )}
    </div>
  );
}
