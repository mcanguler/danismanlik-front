"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  ChevronRight,
  CircleAlert,
  Layers,
  LoaderCircle,
  Mail,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Store,
  Tags,
  UserRound,
} from "lucide-react";
import { ServicesPageShell } from "@/components/marketing/services-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { isApiError } from "@/lib/query-errors";
import {
  getContractRequiredMessage,
  isContractRequiredError,
} from "@/lib/contracts";
import { ROLES } from "@/lib/auth";
import { QuickAuthDialog } from "@/components/auth/quick-auth-dialog";
import { useAuth } from "@/lib/auth-hooks";
import { ProductCard } from "@/components/products/product-card";
import { ProductImageGallery } from "@/components/products/product-image-gallery";
import { toast } from "@/components/ui/toast";
import { formatPrice } from "@/lib/format";
import {
  CART_ITEM_TYPES,
  PRODUCT_FIELD_TYPES,
  PRODUCT_TYPES,
  isOptionBasedFieldType,
  minQuantityLimit,
  productQuantityCap,
  remainingPurchaseQuantity,
  useAddCartItem,
  useCartQuery,
  useCheckoutCart,
  usePublicProductQuery,
  usePublicProductsQuery,
  variationOptionsLabel,
} from "@/lib/products";
import { useOrdersQuery } from "@/lib/orders";
import { useContactInfo } from "@/lib/contact";

const CARD_CTA_CLASS =
  "inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-burgundy-light shadow-md transition-all";

function getErrorMessage(error) {
  if (isApiError(error)) return error.message || "Beklenmeyen bir hata oluştu";
  return "Beklenmeyen bir hata oluştu";
}

function FieldInput({
  field,
  value,
  onChange,
  isOptionAllowed,
  isOptionSoldOut,
}) {
  const labelId = `field_label_${field.key}`;

  if (field.type === PRODUCT_FIELD_TYPES.INPUT) {
    return (
      <Input
        id={`field_${field.key}`}
        maxLength={500}
        onChange={(event) => onChange(field, event.target.value)}
        placeholder={field.is_required ? "Zorunlu alan" : "Opsiyonel"}
        type="text"
        value={value ?? ""}
      />
    );
  }

  if (field.type === PRODUCT_FIELD_TYPES.SELECT) {
    return (
      <select
        className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 disabled:bg-muted/50 disabled:text-muted-foreground"
        id={`field_${field.key}`}
        onChange={(event) => onChange(field, event.target.value)}
        value={value ?? ""}
      >
        <option value="">Seçin</option>
        {(field.options ?? []).map((option) => {
          const allowed = isOptionAllowed ? isOptionAllowed(field, option.id) : true;
          const soldOut = allowed && isOptionSoldOut ? isOptionSoldOut(field, option.id) : false;
          return (
            <option
              disabled={!allowed}
              hidden={!allowed}
              key={option.id}
              value={option.id}
            >
              {soldOut ? `${option.label} (Tükendi)` : option.label}
            </option>
          );
        })}
      </select>
    );
  }

  const options = field.options ?? [];

  if (field.type === PRODUCT_FIELD_TYPES.RADIO) {
    return (
      <div className="flex flex-col gap-1.5">
        <div
          aria-labelledby={labelId}
          aria-required={field.is_required || undefined}
          className="flex flex-wrap gap-2"
          role="radiogroup"
        >
          {options.map((option) => {
            const allowed = isOptionAllowed ? isOptionAllowed(field, option.id) : true;
            const soldOut = allowed && isOptionSoldOut ? isOptionSoldOut(field, option.id) : false;
            const selected = value === String(option.id);
            return (
              <button
                aria-checked={selected}
                aria-label={soldOut ? `${option.label}, tükendi` : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through",
                  soldOut && "line-through opacity-60",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input hover:bg-accent"
                )}
                disabled={!allowed}
                key={option.id}
                onClick={() => onChange(field, String(option.id))}
                role="radio"
                type="button"
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {!field.is_required && value ? (
          <button
            className="self-start text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            onClick={() => onChange(field, "")}
            type="button"
          >
            Seçimi kaldır
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      aria-labelledby={labelId}
      className="flex flex-wrap gap-2"
      role="group"
    >
      {options.map((option) => {
        const selected = (value ?? []).includes(String(option.id));
        const allowed = isOptionAllowed ? isOptionAllowed(field, option.id) : true;
        const soldOut = allowed && isOptionSoldOut ? isOptionSoldOut(field, option.id) : false;
        return (
          <button
            aria-checked={selected}
            aria-label={soldOut ? `${option.label}, tükendi` : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through",
              soldOut && "line-through opacity-60",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input hover:bg-accent"
            )}
            disabled={!allowed}
            key={option.id}
            onClick={() => {
              const current = value ?? [];
              const next = selected
                ? current.filter((item) => item !== String(option.id))
                : [...current, String(option.id)];
              onChange(field, next);
            }}
            role="checkbox"
            type="button"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// Varsayılan varyasyon: stokta olanlar içinde en ucuz; hepsi tükenmişse en ucuz.
function pickDefaultVariation(variations) {
  const price = (v) => Number(v.effective_price ?? v.price ?? 0);
  const sorted = [...variations].sort(
    (a, b) => price(a) - price(b) || (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  return sorted.find((v) => Number(v.stock) > 0) ?? sorted[0] ?? null;
}

function selectedOptionsKey(selected) {
  if (!selected || typeof selected !== "object") return "{}";
  return JSON.stringify(
    Object.keys(selected)
      .sort()
      .map((key) => {
        const value = selected[key];
        return [
          key,
          Array.isArray(value) ? value.map(String).sort() : String(value),
        ];
      })
  );
}

function PurchasePanel({ product, initialVariationId = null }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const addCartItem = useAddCartItem();
  const checkoutCart = useCheckoutCart();
  const cartQuery = useCartQuery({ enabled: status !== "loading" });
  const ordersQuery = useOrdersQuery({
    enabled: status === "authenticated",
  });

  const variations = product.variations ?? [];
  const hasVariations = variations.length > 0 && product.type === PRODUCT_TYPES.PHYSICAL;

  // Variation -> alan eşleşmesi backend'in id bazlı options dizisiyle yapılır:
  // options: [{ id, label, product_field_id }]
  const fieldsById = useMemo(
    () =>
      new Map(
        (product.fields ?? []).map((field) => [String(field.id), field])
      ),
    [product.fields]
  );

  const variationToValues = (variation) => {
    const values = {};
    for (const option of variation?.options ?? []) {
      const field = fieldsById.get(String(option.product_field_id));
      if (!field || !isOptionBasedFieldType(field.type)) continue;
      if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
        values[field.key] = [...(values[field.key] ?? []), String(option.id)];
        continue;
      }
      values[field.key] = String(option.id);
    }
    return values;
  };

  const variationMatchesValues = (variation, values) => {
    const covered = (variation?.options ?? [])
      .map((option) => fieldsById.get(String(option.product_field_id)))
      .filter((field) => field && isOptionBasedFieldType(field.type));
    if (covered.length === 0) return false;
    return covered.every((field) => {
      const expected = String(
        (variation.options ?? []).find(
          (option) => String(option.product_field_id) === String(field.id)
        )?.id ?? ""
      );
      const value = values[field.key];
      if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
        return Array.isArray(value) && value.includes(expected);
      }
      return String(value ?? "") === expected;
    });
  };

  // Kısmi uyumluluk: yalnızca değeri seçilmiş alanlar karşılaştırılır, boş
  // alanlar engel değildir. Seçenekleri devre dışı bırakma kararı buna göre
  // verilir; aksi halde tüm seçimler kaldırılınca hiçbir varyasyon tam
  // eşleşmediği için bütün seçenekler kilitleniyordu.
  const variationCompatibleWith = (variation, values) =>
    (variation?.options ?? []).every((option) => {
      const field = fieldsById.get(String(option.product_field_id));
      if (!field || !isOptionBasedFieldType(field.type)) return true;
      const value = values[field.key];
      const expected = String(option.id);
      if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
        if (!Array.isArray(value) || value.length === 0) return true;
        return value.includes(expected);
      }
      if (value == null || value === "") return true;
      return String(value) === expected;
    });

  // Listeden belirli bir varyasyon kartıyla gelindiyse o varyasyon seçili açılır.
  // Aksi halde backend'in default_variation_id'si (stokta en ucuz) kullanılır.
  const initialVariation = hasVariations
    ? (variations.find(
        (variation) => String(variation.id) === String(initialVariationId ?? "")
      ) ??
      variations.find(
        (variation) => String(variation.id) === String(product.default_variation_id ?? "")
      ) ??
      pickDefaultVariation(variations) ??
      variations[0])
    : null;
  const [quantity, setQuantity] = useState(1);
  const [variationId, setVariationId] = useState(
    initialVariation ? String(initialVariation.id) : ""
  );
  const [optionValues, setOptionValues] = useState(() =>
    initialVariation ? variationToValues(initialVariation) : {}
  );
  const [pending, setPending] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  // Geçersiz kombinasyon engelleme: bir seçenek, mevcut seçimlerle en az
  // bir varyasyonla uyumluysa seçilebilir; değilse devre dışıdır.
  const candidateValues = (field, optionId) => {
    const isCheckbox = field.type === PRODUCT_FIELD_TYPES.CHECKBOX;
    const candidate = { ...optionValues };
    if (isCheckbox) {
      const current = Array.isArray(optionValues[field.key])
        ? optionValues[field.key]
        : [];
      candidate[field.key] = current.includes(String(optionId))
        ? current
        : [...current, String(optionId)];
    } else {
      candidate[field.key] = String(optionId);
    }
    return candidate;
  };

  const isOptionAllowed = (field, optionId) => {
    if (!hasVariations) return true;
    const candidate = candidateValues(field, optionId);
    return variations.some((variation) =>
      variationCompatibleWith(variation, candidate)
    );
  };

  // Mevcut seçimle uyumlu tüm varyasyonların stoku bittiyse seçenek "Tükendi".
  const isOptionSoldOut = (field, optionId) => {
    if (!hasVariations) return false;
    const candidate = candidateValues(field, optionId);
    const compatible = variations.filter((variation) =>
      variationCompatibleWith(variation, candidate)
    );
    return (
      compatible.length > 0 &&
      compatible.every((variation) => Number(variation.stock) <= 0)
    );
  };

  const selectedVariation = hasVariations
    ? variations.find((variation) => String(variation.id) === String(variationId)) ?? null
    : null;

  // Seçenekler tamamlanınca eşleşen varyasyon bulunamıyorsa gönderim engellenir
  const selectedOptionsValueCount = (product.fields ?? []).filter((field) => {
    if (!isOptionBasedFieldType(field.type)) return false;
    const value = optionValues[field.key];
    if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
      return Array.isArray(value) && value.length > 0;
    }
    return value != null && value !== "";
  }).length;
  const variationPending = hasVariations && !selectedVariation;
  const hasOptionSelections = selectedOptionsValueCount > 0;

  const price = formatPrice(
    selectedVariation ? selectedVariation.effective_price : product.effective_price
  );
  // İndirim, normal ürün ve varyasyonda aynı kuralla fiyatlardan hesaplanır:
  // geçerli fiyat liste fiyatından düşükse liste fiyatı üstü çizili gösterilir.
  const priceSource = selectedVariation ?? product;
  const currentPrice = Number(priceSource.effective_price ?? priceSource.price ?? 0);
  const listPrice = Number(priceSource.price ?? 0);
  const originalPrice = listPrice > 0 && currentPrice < listPrice ? listPrice : null;
  const discountRate =
    originalPrice && Number(originalPrice) > 0 && currentPrice < Number(originalPrice)
      ? Math.round(((Number(originalPrice) - currentPrice) / Number(originalPrice)) * 100)
      : 0;

  const stock = selectedVariation ? selectedVariation.stock : product.stock;
  const isDigital = product.type === PRODUCT_TYPES.DIGITAL;
  const cartItems = cartQuery.data?.items ?? [];
  const remainingQty = remainingPurchaseQuantity({
    product,
    cartItems,
    orders: ordersQuery.data ?? [],
  });
  const sameProductInCart = cartItems.filter(
    (item) =>
      (item.item_type ?? CART_ITEM_TYPES.PRODUCT) === CART_ITEM_TYPES.PRODUCT &&
      String(item.product_id ?? item.product?.id) === String(product.id)
  );
  const digitalInCart = isDigital && sameProductInCart.length > 0;
  // Fiziksel üründe sepetteki aynı varyasyon adedi stoktan düşülür.
  const inCartForStock = sameProductInCart
    .filter(
      (item) =>
        String(item.variation_id ?? "") === String(selectedVariation?.id ?? "")
    )
    .reduce((sum, item) => sum + Number(item.quantity ?? 0), 0);
  const stockCap = productQuantityCap({ product, variation: selectedVariation });
  const typeCap = isDigital
    ? digitalInCart
      ? 0
      : 1
    : stockCap == null
      ? null
      : stockCap - inCartForStock;
  const maxQuantity = Math.max(0, minQuantityLimit(typeCap, remainingQty) ?? 99);
  const effectiveQuantity = Math.min(quantity, Math.max(1, maxQuantity));

  // hasVariations ise seçenekler tamamen ve geçerli eşleşmeyle seçilmiş olmalı
  const invalidCombination = hasVariations && (
    hasOptionSelections
      ? !selectedVariation
      : selectedOptionsValueCount !== (product.fields ?? []).filter(
          (field) => isOptionBasedFieldType(field.type)
        ).length || false
  );

  const requiredMissing = useMemo(
    () =>
      (product.fields ?? []).some((field) => {
        if (!field.is_required) return false;
        const value = optionValues[field.key];
        if (isOptionBasedFieldType(field.type)) {
          if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
            return !Array.isArray(value) || value.length === 0;
          }
          return value == null || value === "";
        }
        return !value || String(value).trim() === "";
      }),
    [product.fields, optionValues]
  );

  const setFieldValue = (field, value) => {
    const next = { ...optionValues, [field.key]: value };
    setOptionValues(next);
    if (!hasVariations) return;
    const stillValid =
      selectedVariation != null &&
      variationMatchesValues(selectedVariation, next);
    if (stillValid) return;
    const match = variations.find((variation) =>
      variationMatchesValues(variation, next)
    );
    setVariationId(match ? String(match.id) : "");
  };

  const buildPayload = () => {
    const payload = {
      product_id: product.id,
      quantity: isDigital ? 1 : effectiveQuantity,
    };
    if (selectedVariation) {
      payload.variation_id = selectedVariation.id;
    }
    const selectedOptions = {};
    for (const field of product.fields ?? []) {
      const value = optionValues[field.key];
      if (value == null) continue;
      if (Array.isArray(value)) {
        if (value.length > 0) {
          selectedOptions[field.key] = value.map((item) => Number(item));
        }
        continue;
      }
      if (String(value).trim() !== "") {
        selectedOptions[field.key] = field.type === PRODUCT_FIELD_TYPES.INPUT
          ? String(value).trim()
          : Number(value);
      }
    }
    if (Object.keys(selectedOptions).length > 0) {
      payload.selected_options = selectedOptions;
    }
    return payload;
  };

  const buildSnapshot = () => ({
    unitPrice: Number(
      selectedVariation ? selectedVariation.effective_price : product.effective_price
    ),
    product: {
      id: product.id,
      type: product.type,
      title: product.title,
      slug: product.slug,
      thumbnail: product.thumbnail,
      stock: product.stock ?? null,
      max_purchase_quantity: product.max_purchase_quantity ?? null,
      fields: product.fields ?? [],
    },
    variation: selectedVariation
      ? {
          id: selectedVariation.id,
          sku: selectedVariation.sku,
          stock: selectedVariation.stock ?? null,
        }
      : null,
  });

  const addToCart = async () => {
    const payload = buildPayload();
    const item = await addCartItem.mutateAsync({
      ...payload,
      _snapshot: buildSnapshot(),
    });
    return item;
  };

  const ensureCustomerRole = () => {
    if (status === "authenticated" && user?.role !== ROLES.CUSTOMER) {
      toast.add({
        title: "Sipariş oluşturulamaz",
        description: "Sipariş oluşturmak için müşteri hesabı gereklidir.",
        type: "error",
      });
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (!ensureCustomerRole()) return;
    if (requiredMissing || invalidCombination) {
      toast.add({
        title: "Eksik alanlar var",
        description: "Lütfen zorunlu seçenekleri doldurun.",
        type: "error",
      });
      return;
    }
    if (remainingQty != null && effectiveQuantity > remainingQty) {
      toast.add({
        title: "Alım limiti aşıldı",
        description:
          remainingQty < 1
            ? `Bu üründen en fazla ${product.max_purchase_quantity} adet satın alabilirsiniz.`
            : `Bu üründen en fazla ${remainingQty} adet daha ekleyebilirsiniz.`,
        type: "info",
      });
      return;
    }
    setPending(true);
    // Aynı varyasyon + aynı seçimler sepette varsa adet birleşir.
    const nextKey = selectedOptionsKey(buildPayload().selected_options);
    const willMerge = sameProductInCart.some(
      (item) =>
        String(item.variation_id ?? "") === String(selectedVariation?.id ?? "") &&
        selectedOptionsKey(item.selected_options) === nextKey
    );
    addToCart()
      .then(() => {
        toast.add(
          willMerge
            ? {
                title: "Sepetteki adet güncellendi",
                description: `${product.title} için sepetinizdeki adet artırıldı.`,
                type: "success",
              }
            : {
                title: "Sepete eklendi",
                description: `${product.title} sepetinize eklendi.`,
                type: "success",
              }
        );
      })
      .catch((error) => {
        toast.add({
          title: "Sepete eklenemedi",
          description: getErrorMessage(error),
          type: "error",
        });
      })
      .finally(() => setPending(false));
  };

  const handleBuyNow = async () => {
    if (!ensureCustomerRole()) return;
    if (requiredMissing || invalidCombination) {
      toast.add({
        title: "Eksik alanlar var",
        description: "Lütfen zorunlu seçenekleri doldurun.",
        type: "error",
      });
      return;
    }
    if (remainingQty != null && effectiveQuantity > remainingQty) {
      toast.add({
        title: "Alım limiti aşıldı",
        description:
          remainingQty < 1
            ? `Bu üründen en fazla ${product.max_purchase_quantity} adet satın alabilirsiniz.`
            : `Bu üründen en fazla ${remainingQty} adet daha ekleyebilirsiniz.`,
        type: "info",
      });
      return;
    }
    setPending(true);

    try {
      await addToCart();
    } catch (error) {
      toast.add({
        title: "Sepete eklenemedi",
        description: getErrorMessage(error),
        type: "error",
      });
      setPending(false);
      return;
    }

    // Misafir: ürün sepete eklendi; giriş/kayıt sayfada açılan pencerede
    // yapılır ve ödeme kaldığı yerden sürer (randevu sihirbazındaki gibi).
    if (status === "unauthenticated") {
      setPending(false);
      setAuthOpen(true);
      return;
    }

    await continueToPayment();
  };

  // Sepet sunucu tarafında ödemeye dönüştürülür (misafir sepeti, oturum
  // açıldıysa önce hesaba aktarılır: useCheckoutCart).
  const continueToPayment = async () => {
    setPending(true);
    let order;
    try {
      // Aktif mesafeli satış sözleşmesi varsa backend 422 döndürür;
      // onayın sepeti geçişiyle alınması için alan gönderilmez.
      order = await checkoutCart.mutateAsync();
    } catch (error) {
      if (isContractRequiredError(error)) {
        toast.add({
          title: "Sözleşme onayı gerekli",
          description:
            "Ürün sepetinize eklendi; onayı sepet sayfasından tamamlayabilirsiniz.",
          type: "info",
        });
        setPending(false);
        router.push("/sepet");
        return;
      }
      toast.add({
        title: "Sipariş oluşturulamadı",
        description: getErrorMessage(error),
        type: "error",
      });
      setPending(false);
      return;
    }

    setPending(false);
    try {
      router.push(`/odeme/${order.id}`);
    } catch (error) {
      console.error("Ödeme sayfasına yönlendirilemedi", error);
    }
  };

  return (
    <div className="rounded-3xl border border-border-delicate bg-canvas-pure p-6 shadow-[0_12px_32px_-4px_rgba(92,29,36,0.06)]">
      <div className="flex flex-col gap-1">
        <span className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-secondary">
          Fiyat
        </span>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-headline-lg text-headline-lg font-bold text-primary">
            {price}
          </span>
          {originalPrice && (
            <span className="font-body-md text-body-md text-outline line-through">
              {formatPrice(originalPrice)}
            </span>
          )}
          {discountRate > 0 && (
            <span className="rounded-full bg-accent-gold px-2.5 py-0.5 font-label-sm text-label-sm font-bold text-primary">
              %{discountRate} İndirim
            </span>
          )}
        </div>
        {originalPrice && Number(originalPrice) > currentPrice && (
          <span className="font-body-sm text-body-sm font-semibold text-primary-container">
            {formatPrice(Number(originalPrice) - currentPrice)} tasarruf edersiniz
          </span>
        )}
      {selectedVariation && (variationOptionsLabel(selectedVariation) || "") !== "" && (
        <p className="mt-2 text-sm text-on-surface-variant">
          Seçili: {variationOptionsLabel(selectedVariation)}
        </p>
      )}
      {remainingQty != null && (
        <p className="mt-2 text-xs text-muted-foreground">
          {remainingQty < 1
            ? `Bu üründen en fazla ${product.max_purchase_quantity} adet satın alabilirsiniz.`
            : `Kalan alım hakkınız: ${remainingQty} adet`}
        </p>
      )}
      </div>

      {(product.fields ?? []).length > 0 && (
        <div className="mt-5 flex flex-col gap-4">
          <p className="font-label-md text-label-md font-semibold uppercase tracking-wider text-secondary">
            Seçenekler
          </p>
          {(product.fields ?? []).map((field) => (
            <div className="flex flex-col gap-1.5" key={field.id}>
              {isOptionBasedFieldType(field.type) &&
              field.type !== PRODUCT_FIELD_TYPES.SELECT ? (
                <p
                  className="text-sm font-medium leading-none"
                  id={`field_label_${field.key}`}
                >
                  {field.name}
                  {field.is_required && <span className="text-destructive"> *</span>}
                  {field.type === PRODUCT_FIELD_TYPES.CHECKBOX &&
                    (field.options ?? []).length > 1 && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        (Birden fazla seçebilirsiniz)
                      </span>
                    )}
                </p>
              ) : (
                <Label htmlFor={`field_${field.key}`}>
                  {field.name}
                  {field.is_required && <span className="text-destructive"> *</span>}
                </Label>
              )}
              <FieldInput
                field={field}
                isOptionAllowed={isOptionAllowed}
                isOptionSoldOut={isOptionSoldOut}
                onChange={setFieldValue}
                value={optionValues[field.key]}
              />
            </div>
          ))}
        </div>
      )}

      {variationPending && hasOptionSelections && (
        <p className="flex items-center gap-1.5 pt-4 text-xs text-muted-foreground">
          <CircleAlert className="size-3.5 shrink-0" />
          Seçilen seçenekler geçerli bir varyasyonla eşleşmiyor; lütfen
          uyumlu bir seçim yapın.
        </p>
      )}
      {isDigital ? (
        <p className="mt-5 flex items-center gap-1.5 font-body-sm text-body-sm text-muted-foreground">
          <CircleAlert className="size-3.5 shrink-0" />
          {digitalInCart
            ? "Bu dijital ürün zaten sepetinizde."
            : "Dijital ürünlerden yalnızca 1 adet satın alınabilir."}
        </p>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="shrink-0 font-label-md text-label-md">Adet</span>
          <div className="flex items-center rounded-xl border border-input p-1">
            <button
              aria-label="Adedi azalt"
              className="flex size-8 items-center justify-center rounded-lg text-primary hover:bg-blush-surface disabled:opacity-40"
              disabled={effectiveQuantity <= 1}
              onClick={() => setQuantity(Math.max(1, effectiveQuantity - 1))}
              type="button"
            >
              <Minus className="size-4" />
            </button>
            <span
              aria-live="polite"
              className="min-w-10 text-center text-sm font-semibold tabular-nums text-primary"
            >
              {effectiveQuantity}
            </span>
            <button
              aria-label="Adedi artır"
              className="flex size-8 items-center justify-center rounded-lg text-primary hover:bg-blush-surface disabled:opacity-40"
              disabled={effectiveQuantity >= maxQuantity}
              onClick={() => setQuantity(Math.min(maxQuantity, effectiveQuantity + 1))}
              type="button"
            >
              <Plus className="size-4" />
            </button>
          </div>
          <span className="font-body-sm text-body-sm text-muted-foreground">
            {stock > 0
              ? inCartForStock > 0
                ? `Stok: ${stock} (sepetinizde ${inCartForStock})`
                : `Stok: ${stock}`
              : "Tükendi"}
          </span>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {digitalInCart ? (
          <Button
            className="h-12 w-full rounded-full text-base"
            render={<Link href="/sepet" />}
          >
            <Store className="size-4" />
            Sepete Git
          </Button>
        ) : (
          <>
        <Button
          className="h-12 w-full rounded-full text-base"
          disabled={pending || invalidCombination || (!isDigital && stock <= 0) || maxQuantity < 1}
          onClick={handleAddToCart}
          type="button"
        >
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Store className="size-4" />
          )}
          {pending ? "İşleniyor..." : "Sepete Ekle"}
        </Button>
        <Button
          className="h-12 w-full rounded-full text-base"
          disabled={pending || invalidCombination || (!isDigital && stock <= 0) || maxQuantity < 1}
          onClick={handleBuyNow}
          type="button"
          variant="outline"
        >
          <ChevronRight className="size-4" />
          Hemen Satın Al
        </Button>
          </>
        )}
      </div>
      <ul className="mt-5 flex flex-col gap-2 font-body-sm text-body-sm text-on-surface-variant">
        <li className="flex items-center gap-2">
          <ShieldCheck className="size-4 shrink-0 text-primary-container" />
          256-Bit SSL Güvenli Ödeme
        </li>
        {isDigital && (
          <li className="flex items-center gap-2">
            <Mail className="size-4 shrink-0 text-primary-container" />
            Anında e-posta ile teslim
          </li>
        )}
      </ul>
      {isDigital && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-border-delicate bg-blush-surface/60">
          <ul className="flex flex-col gap-3 p-4">
            <li className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-canvas-pure text-primary-container shadow-sm">
                <Mail className="size-4" />
              </span>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md font-semibold text-primary">
                  E-posta ile teslim
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Satın alma sonrası ürün e-posta adresinize gönderilir.
                </span>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-canvas-pure text-primary-container shadow-sm">
                <UserRound className="size-4" />
              </span>
              <div className="flex flex-col">
                <span className="font-label-md text-label-md font-semibold text-primary">
                  Hesabım&apos;dan erişim
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Ürününüzü dilediğiniz zaman Hesabım bölümünden görüntüleyebilirsiniz.
                </span>
              </div>
            </li>
          </ul>
          <div className="flex items-center gap-2 border-t border-border-delicate bg-canvas-pure/70 px-4 py-2.5">
            <CircleAlert className="size-4 shrink-0 text-primary-container" />
            <span className="font-label-sm text-label-sm font-semibold text-on-surface-variant">
              Bu ürün iade edilemez ve değiştirilemez.
            </span>
          </div>
        </div>
      )}

      <QuickAuthDialog
        description="Ürün sepetinize eklendi. Ödemeye geçmek için telefon numaranızla giriş yapın ya da hemen üye olun."
        onAuthenticated={(authUser) => {
          if (authUser?.role !== ROLES.CUSTOMER) {
            toast.add({
              title: "Sipariş oluşturulamaz",
              description: "Sipariş oluşturmak için müşteri hesabı gereklidir.",
              type: "error",
            });
            return;
          }
          continueToPayment();
        }}
        onOpenChange={setAuthOpen}
        open={authOpen}
        purpose="siparişinize"
      />
    </div>
  );
}

const DIGITAL_FAQ = [
  {
    q: "Ürüne nasıl erişirim?",
    a: "Satın alma tamamlandığında ürün e-posta adresinize gönderilir; ayrıca Hesabım bölümünden dilediğiniz zaman görüntüleyebilirsiniz.",
  },
  {
    q: "Hangi cihazlarda kullanabilirim?",
    a: "Telefon, tablet ve bilgisayarda dosyayı açabilen uygulamalarla kullanabilirsiniz.",
  },
  {
    q: "İnternet bağlantısı olmadan okuyabilir miyim?",
    a: "Dosyayı cihazınıza indirdikten sonra çevrimdışı kullanabilirsiniz.",
  },
  {
    q: "Ürünü yazdırabilir miyim?",
    a: "Kişisel kullanım için yazdırabilirsiniz; içeriğin çoğaltılması ve paylaşılması yasaktır.",
  },
];

function ProductInfoTabs({ product }) {
  const [tab, setTab] = useState("about");
  const isDigital = product.type === PRODUCT_TYPES.DIGITAL;
  const hasAbout = Boolean(product.description || product.content);
  const active = tab === "about" && !hasAbout ? "delivery" : tab;
  const tabs = [
    ...(hasAbout ? [{ id: "about", label: "Ürün Hakkında" }] : []),
    { id: "delivery", label: "Teslimat ve İade" },
  ];

  return (
    <section className="mt-14 rounded-3xl border border-border-delicate bg-canvas-pure p-6 sm:p-10">
      <div
        aria-label="Ürün bilgileri"
        className="mb-6 flex gap-2 border-b border-border-delicate"
        role="tablist"
      >
        {tabs.map((item) => (
          <button
            aria-controls={`product-tab-${item.id}`}
            aria-selected={active === item.id}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 font-label-md text-label-md font-semibold transition-colors",
              active === item.id
                ? "border-primary text-primary"
                : "border-transparent text-on-surface-variant hover:text-primary"
            )}
            id={`product-tab-btn-${item.id}`}
            key={item.id}
            onClick={() => setTab(item.id)}
            role="tab"
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      {active === "about" ? (
        <div
          aria-labelledby="product-tab-btn-about"
          id="product-tab-about"
          role="tabpanel"
        >
          <div
            className="prose prose-sm max-w-none font-body-md text-body-md text-on-surface-variant [&_h1]:text-primary [&_h2]:text-primary [&_h3]:text-primary [&_strong]:text-primary"
            dangerouslySetInnerHTML={{
              __html: product.content || product.description || "",
            }}
          />
        </div>
      ) : (
        <div
          aria-labelledby="product-tab-btn-delivery"
          className="font-body-md text-body-md text-on-surface-variant"
          id="product-tab-delivery"
          role="tabpanel"
        >
          {isDigital ? (
            <ul className="list-disc space-y-2 pl-5">
              <li>Satın alma sonrası ürün e-posta adresinize gönderilir.</li>
              <li>Hesabım bölümünden ürününüze dilediğiniz zaman erişebilirsiniz.</li>
              <li>Dijital ürünler iade edilemez ve değiştirilemez.</li>
            </ul>
          ) : (
            <ul className="list-disc space-y-2 pl-5">
              <li>Siparişiniz hazırlanarak adresinize kargo ile gönderilir.</li>
              <li>Teslimat ve iade konusunda sorularınız için bizimle iletişime geçebilirsiniz.</li>
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function ProductFaq() {
  return (
    <section className="mt-10 rounded-3xl border border-border-delicate bg-canvas-pure p-6 sm:p-10">
      <h2 className="mb-4 font-title-md text-title-md font-semibold text-primary">
        Sıkça Sorulan Sorular
      </h2>
      <div className="flex flex-col divide-y divide-border-delicate">
        {DIGITAL_FAQ.map((item) => (
          <details className="group py-3" key={item.q}>
            <summary className="cursor-pointer list-none font-label-md text-label-md font-semibold text-primary">
              {item.q}
            </summary>
            <p className="mt-2 font-body-md text-body-md text-on-surface-variant">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function ProductSupportBand() {
  const contact = useContactInfo();
  return (
    <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border-delicate bg-blush-surface/60 p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-canvas-pure text-primary-container shadow-sm">
          <MessageCircle className="size-5" />
        </span>
        <div className="flex flex-col">
          <span className="font-label-md text-label-md font-semibold text-primary">
            Sorunuz mu var?
          </span>
          <span className="font-body-sm text-body-sm text-on-surface-variant">
            WhatsApp destek hattımızdan bize ulaşabilirsiniz.
          </span>
        </div>
      </div>
      <a
        className={CARD_CTA_CLASS}
        href={contact.whatsappUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        WhatsApp ile Yaz
      </a>
    </section>
  );
}

export function ProductStoreDetail({
  slug,
  initialProduct,
  initialProducts = [],
  initialVariationId = null,
}) {
  const listQuery = usePublicProductsQuery({}, {
    initialData: initialProducts.length > 0 ? initialProducts : undefined,
  });
  const products = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  // Detay uç noktası slug veya id kabul eder; listede gizli ürünler de açılır.
  const slugKey = String(slug ?? "");
  const initialDetailMatches =
    initialProduct != null &&
    (String(initialProduct.slug) === slugKey || String(initialProduct.id) === slugKey);
  const detailQuery = usePublicProductQuery(encodeURIComponent(slugKey), {
    enabled: slugKey !== "",
    initialData: initialDetailMatches ? initialProduct : undefined,
  });
  const product = detailQuery.data;
  const notFound = detailQuery.isError && detailQuery.error?.status === 404;

  const related = useMemo(() => {
    if (!product) return [];
    const categoryId = product.product_category_id;
    return products
      .filter((item) => item.id !== product.id)
      .filter((item) => categoryId != null && item.product_category_id === categoryId)
      .slice(0, 3);
  }, [product, products]);

  return (
    <ServicesPageShell>
      {detailQuery.isPending && (
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6">
          <div className="flex justify-center">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        </div>
      )}

      {notFound && (
        <div className="mx-auto w-full max-w-2xl px-4 py-20 sm:px-6">
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-border-delicate bg-canvas-pure px-4 py-16 text-center">
            <Package className="size-8 text-accent-gold" />
            <p className="font-title-md text-title-md font-semibold text-primary">
              Ürün bulunamadı
            </p>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Aradığınız ürün mevcut değil veya satıştan kaldırılmış olabilir.
            </p>
            <Link className={cn(CARD_CTA_CLASS, "mt-2")} href="/urunler">
              Tüm Ürünleri Görüntüle
            </Link>
          </div>
        </div>
      )}

      {!notFound && !detailQuery.isPending && (
        <div className="py-10">
          <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
            {detailQuery.isError && (
              <div className="flex flex-col items-center gap-3 rounded-3xl border border-border-delicate bg-canvas-pure px-4 py-14 text-center">
                <CircleAlert className="size-7 text-destructive" />
                <p className="font-body-md text-body-md text-on-surface-variant">
                  Ürün detayı yüklenemedi. Lütfen tekrar deneyin.
                </p>
              </div>
            )}
            {product && (
              <>
                <nav
                  aria-label="Sayfa yolu"
                  className="mb-6 flex flex-wrap items-center gap-2 font-body-sm text-body-sm text-on-surface-variant"
                >
                  <Link className="transition-colors hover:text-primary-container" href="/">
                    Anasayfa
                  </Link>
                  <ChevronRight className="size-3.5 text-outline" />
                  <Link className="transition-colors hover:text-primary-container" href="/urunler">
                    Ürünler
                  </Link>
                  {product.category?.name && (
                    <>
                      <ChevronRight className="size-3.5 text-outline" />
                      <Link
                        className="transition-colors hover:text-primary-container"
                        href={`/urunler?category=${product.category.slug || ""}`}
                      >
                        {product.category.name}
                      </Link>
                    </>
                  )}
                  <ChevronRight className="size-3.5 text-outline" />
                  <span aria-current="page" className="font-medium text-primary">
                    {product.title}
                  </span>
                </nav>
                <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                  <ProductImageGallery product={product} />

                  <div className="flex flex-col gap-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {product.category?.name && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blush-surface px-3.5 py-1 font-label-sm text-label-sm font-bold text-primary">
                          <Tags className="size-3.5 text-accent-gold" />
                          {product.category.name}
                        </span>
                      )}


                    </div>
                    <h1 className="font-headline-md text-headline-md font-medium leading-tight tracking-tight text-primary">
                      {product.title}
                    </h1>
                    {product.short_description && (
                      <p className="font-body-md text-body-md text-on-surface-variant">
                        {product.short_description}
                      </p>
                    )}
                    <PurchasePanel
                      initialVariationId={initialVariationId}
                      key={product.id}
                      product={product}
                    />

                  </div>
                </div>

                <ProductInfoTabs key={product.id} product={product} />
                {product.type === PRODUCT_TYPES.DIGITAL && <ProductFaq />}
                <ProductSupportBand />

                {related.length > 0 && (
                  <section className="mt-14">
                    <div className="mb-6 flex items-end justify-between gap-4">
                      <h2 className="font-headline-md text-headline-md font-semibold text-primary">
                        Birlikte Tercih Edilen Ürünler
                      </h2>
                      <Link
                        className="font-label-md text-label-md text-primary-container hover:underline"
                        href="/urunler"
                      >
                        Tüm Ürünleri İncele →
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                      {related.map((item) => (
                        <ProductCard key={item.id} product={item} />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </ServicesPageShell>
  );
}
