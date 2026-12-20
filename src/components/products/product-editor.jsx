"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CircleAlert,
  CloudDownload,
  ExternalLink,
  GalleryHorizontalEnd,
  Info,
  LoaderCircle,
  Lock,
  Package,
  Save,
  Search,
  Settings2,
  SlidersHorizontal,
  Tag,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/ui/status-badge";
import { ContentEditor } from "@/components/ui/content-editor";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import { ApiError } from "@/lib/api";
import { applyApiErrorToForm } from "@/lib/form-api-error";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import {
  IMAGE_ALLOWED_MIME_TYPES,
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_MAX_SIZE_MB,
  buildFormData,
  imageFileError,
} from "@/lib/image-upload";
import {
  PRODUCT_TYPES,
  notifySaveWarnings,
  useCreateProduct,
  useProductCategoriesQuery,
  useUpdateProduct,
  useUploadProductGallery,
} from "@/lib/products";
import { ProductGallery } from "@/components/products/product-gallery";
import { ProductStagedGallery } from "@/components/products/product-staged-gallery";
import { ProductFields } from "@/components/products/product-fields";
import { ProductVariations } from "@/components/products/product-variations";
import { ProductDownloads } from "@/components/products/product-downloads";

const FORM_ID = "product-editor-form";
const SEO_TITLE_LIMIT = 60;
const SEO_DESCRIPTION_LIMIT = 160;

const PRICE_POSITIVE_MESSAGE = "Fiyat 0 TL'den büyük olmalıdır";

const optionalDiscount = z.union([
  z.literal(""),
  z.coerce
    .number({ message: "Geçerli bir fiyat girin" })
    .gt(0, "İndirimli fiyat 0 TL'den büyük olmalıdır"),
]);

const productBaseSchema = z.object({
    type: z.enum([PRODUCT_TYPES.PHYSICAL, PRODUCT_TYPES.DIGITAL]),
    title: z
      .string()
      .trim()
      .min(1, "Başlık zorunludur")
      .max(255, "En fazla 255 karakter olabilir"),
    description: z.string(),
    content: z.string(),
    thumbnail: z
      .any()
      .refine(
        (value) => value == null || IMAGE_ALLOWED_MIME_TYPES.includes(value.type),
        "Sadece JPG, JPEG, PNG ve WEBP formatları desteklenir"
      )
      .refine(
        (value) => value == null || value.size <= IMAGE_MAX_SIZE_BYTES,
        `Dosya boyutu en fazla ${IMAGE_MAX_SIZE_MB} MB olabilir`
      ),
    price: z
      .string()
      .trim()
      .min(1, "Fiyat zorunludur")
      .refine((v) => Number.isFinite(Number(v)), "Geçerli bir fiyat girin")
      .refine((v) => Number(v) > 0, PRICE_POSITIVE_MESSAGE),
    discount_price: optionalDiscount,
    stock: z.coerce
      .number({ message: "Geçerli bir stok girin" })
      .int({ message: "Stok tam sayı olmalıdır" })
      .min(0, "Stok 0 veya daha büyük olmalıdır"),
    max_purchase_quantity: z.union([
      z.literal(""),
      z.coerce
        .number({ message: "Geçerli bir adet girin" })
        .int({ message: "Tam sayı olmalıdır" })
        .min(1, "En az 1 olmalıdır"),
    ]),
    product_category_id: z.union([z.literal(""), z.coerce.number().int().min(1)]),
    seo_title: z.string().max(255, "En fazla 255 karakter olabilir"),
    seo_description: z.string(),
    is_active: z.boolean(),
    show_in_listing: z.boolean(),
    show_variations_in_listing: z.boolean(),
  });

const productSchema = productBaseSchema.superRefine((values, ctx) => {
    if (values.discount_price === "" || values.discount_price == null) return;
    if (Number(values.discount_price) >= Number(values.price)) {
      ctx.addIssue({
        code: "custom",
        path: ["discount_price"],
        message: "İndirimli fiyat, fiyattan düşük olmalıdır",
      });
    }
  });

const FIELD_NAMES = Object.keys(productBaseSchema.shape);

function toFormValues(product) {
  return {
    type: product?.type ?? PRODUCT_TYPES.PHYSICAL,
    title: product?.title ?? "",
    description: product?.description ?? "",
    content: product?.content ?? "",
    thumbnail: null,
    price: product?.price != null ? String(product.price) : "",
    discount_price: product?.discount_price ?? "",
    stock: product?.stock ?? 0,
    max_purchase_quantity:
      product?.max_purchase_quantity != null ? String(product.max_purchase_quantity) : "",
    product_category_id:
      product?.product_category_id != null ? String(product.product_category_id) : "",
    seo_title: product?.seo_title ?? "",
    seo_description: product?.seo_description ?? "",
    is_active: product ? Boolean(product.is_active) : true,
    show_in_listing:
      product?.show_in_listing === undefined ? true : Boolean(product.show_in_listing),
    show_variations_in_listing: Boolean(product?.show_variations_in_listing),
  };
}

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

const selectClassName =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

function FieldError({ error }) {
  if (!error?.message) return null;
  return <p className="text-xs text-destructive">{error.message}</p>;
}

function Hint({ children }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

function CharCounter({ value, limit }) {
  const length = String(value ?? "").length;
  return (
    <span
      className={cn(
        "text-xs tabular-nums",
        length > limit ? "text-amber-600" : "text-muted-foreground"
      )}
    >
      {length}/{limit}
    </span>
  );
}

function SectionCard({ id, icon: Icon, title, description, children, action, className }) {
  return (
    <Card className={cn("scroll-mt-48", className)} id={id}>
      <CardHeader className="border-b [.border-b]:pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Icon className="size-4 text-muted-foreground" />
            </span>
            <div>
              <CardTitle>{title}</CardTitle>
              {description && (
                <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
              )}
            </div>
          </div>
          {action}
        </div>
      </CardHeader>
      <CardContent className="pt-4">{children}</CardContent>
    </Card>
  );
}

function LockedSection({ id, icon, title, description }) {
  return (
    <SectionCard description={description} icon={icon} id={id} title={title}>
      <div className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/30 px-4 py-6">
        <Lock className="size-5 shrink-0 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Bu bölüm ürün kaydedildikten sonra açılır. Ürünü oluşturduğunuzda bu
          sayfada kalarak hemen ekleyebilirsiniz.
        </p>
      </div>
    </SectionCard>
  );
}

function SwitchRow({ id, label, description, control, name, disabled }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        <Hint>{description}</Hint>
      </div>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Switch
            checked={field.value}
            disabled={disabled}
            id={id}
            onCheckedChange={field.onChange}
          />
        )}
      />
    </div>
  );
}

export function ProductEditor({ product = null }) {
  const router = useRouter();
  const isEdit = Boolean(product);
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const uploadGallery = useUploadProductGallery();
  const categoriesQuery = useProductCategoriesQuery();
  const categories = categoriesQuery.data ?? [];
  const currentCategoryId = product?.product_category_id;
  const isCategorySelectable = (category) =>
    category.is_active || String(category.id) === String(currentCategoryId);
  const hasInactiveCategory = categories.some((c) => !isCategorySelectable(c));

  const form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: toFormValues(product),
  });
  const { errors, isDirty } = form.formState;
  const [thumbnailRemoved, setThumbnailRemoved] = useState(false);
  const [stagedGallery, setStagedGallery] = useState([]);

  const [type, price, discountPrice, title, seoTitle, seoDescription, description] = useWatch({
    control: form.control,
    name: ["type", "price", "discount_price", "title", "seo_title", "seo_description", "description"],
  });
  const isDigital = type === PRODUCT_TYPES.DIGITAL;
  // Varyasyonlu fiziksel üründe stok varyasyonlar üzerinden tutulur.
  const hasVariations = isEdit && (product?.variations?.length ?? 0) > 0;
  const saving = create.isPending || update.isPending || uploadGallery.isPending;
  const hasUnsaved = isDirty || thumbnailRemoved || stagedGallery.length > 0;

  const discountRate =
    discountPrice !== "" && Number(price) > 0 && Number(discountPrice) < Number(price)
      ? Math.round(((Number(price) - Number(discountPrice)) / Number(price)) * 100)
      : 0;

  // Kaydedilmemiş değişiklik varken sayfadan çıkışta tarayıcı uyarısı.
  useEffect(() => {
    if (!hasUnsaved || saving) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsaved, saving]);

  const handleError = (error) => {
    const message = applyApiErrorToForm(form, error, FIELD_NAMES);
    const hasFieldError =
      error instanceof ApiError &&
      Object.keys(error.errors ?? {}).some((f) => FIELD_NAMES.includes(f));
    toast.add({
      title: isEdit ? "Ürün kaydedilemedi" : "Ürün oluşturulamadı",
      description: hasFieldError
        ? "Kırmızı ile işaretlenen alanları kontrol edin."
        : message,
      type: "error",
    });
  };

  const onInvalid = () => {
    toast.add({
      title: "Eksik veya hatalı alanlar var",
      description: "Kırmızı ile işaretlenen alanları kontrol edin.",
      type: "error",
    });
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const { thumbnail, ...rest } = values;
    const categoryId = rest.product_category_id === "" ? null : Number(rest.product_category_id);
    const maxQty = rest.max_purchase_quantity === "" ? null : Number(rest.max_purchase_quantity);
    const fields = {
      type: rest.type,
      title: rest.title.trim(),
      description: rest.description ?? "",
      content: rest.content ?? "",
      price: Number(rest.price),
      discount_price: rest.discount_price === "" ? null : Number(rest.discount_price),
      ...(isDigital || hasVariations ? {} : { stock: Number(rest.stock) }),
      max_purchase_quantity: maxQty,
      product_category_id: categoryId,
      seo_title: rest.seo_title ?? "",
      seo_description: rest.seo_description ?? "",
      is_active: rest.is_active,
      show_in_listing: rest.show_in_listing,
      show_variations_in_listing: isDigital ? false : rest.show_variations_in_listing,
    };
    const hasNewImage = typeof File !== "undefined" && thumbnail instanceof File;

    // Dosya yoksa JSON; dosya/kaldırma varsa FormData (null alanlar boş string olur).
    const toFormData = (extra = {}) => {
      const data = buildFormData({
        ...fields,
        discount_price: fields.discount_price ?? "",
        max_purchase_quantity: fields.max_purchase_quantity ?? "",
        product_category_id: fields.product_category_id ?? "",
        ...extra,
      });
      if (hasNewImage) data.append("thumbnail", thumbnail);
      return data;
    };

    if (isEdit) {
      const payload =
        hasNewImage || thumbnailRemoved
          ? toFormData({ _method: "PATCH", ...(thumbnailRemoved && !hasNewImage ? { thumbnail_remove: 1 } : {}) })
          : fields;
      try {
        const updated = await update.mutateAsync({ id: product.id, payload });
        setThumbnailRemoved(false);
        form.reset(updated ? toFormValues(updated) : { ...values, thumbnail: null });
        toast.add({ title: "Ürün kaydedildi", type: "success" });
        notifySaveWarnings(updated);
      } catch (error) {
        handleError(error);
      }
      return;
    }

    let created;
    try {
      created = await create.mutateAsync(toFormData());
    } catch (error) {
      handleError(error);
      return;
    }

    if (stagedGallery.length > 0) {
      const { failed } = await uploadGallery.mutateAsync({
        productId: created.id,
        files: stagedGallery,
      });
      if (failed.length > 0) {
        toast.add({
          title: "Bazı galeri görselleri yüklenemedi",
          description: `${failed.join(", ")} — düzenleme sayfasından tekrar ekleyebilirsiniz.`,
          type: "error",
        });
      }
    }
    setStagedGallery([]);
    form.reset(toFormValues(created));
    notifySaveWarnings(created);
    toast.add({
      title: "Ürün oluşturuldu",
      description: isDigital
        ? "Şimdi dijital dosyaları ekleyebilirsiniz."
        : "Şimdi seçenek ve varyasyonları ekleyebilirsiniz.",
      type: "success",
    });
    router.replace(
      `/dashboard/admin/urunler/${created.id}#${isDigital ? "dijital-dosyalar" : "secenekler"}`
    );
  }, onInvalid);

  const navItems = [
    { href: "#genel", label: "Genel" },
    { href: "#medya", label: "Medya" },
    { href: "#fiyat-stok", label: "Fiyat ve Stok" },
    { href: "#seo", label: "SEO" },
    { href: "#secenekler", label: "Seçenekler" },
    isDigital
      ? { href: "#dijital-dosyalar", label: "Dijital Dosyalar" }
      : { href: "#varyasyonlar", label: "Varyasyonlar" },
  ];

  const previewSlug = product?.slug || "urun-adi";
  const previewTitle = seoTitle?.trim() || title?.trim() || "Ürün başlığı";
  const previewDescription =
    seoDescription?.trim() || description?.trim() || "Ürün açıklaması burada görünür.";

  return (
    <div className="w-full flex-1">
      {/* Yapışkan üst çubuk: başlık, durum ve tek kaydet butonu */}
      {/* P17-B10: Mobilde sabit başlık tek satıra iner (açıklama gizli, "Mağazada Gör" yalnız simge). */}
      <div className="sticky top-14 z-20 border-b md:top-16 bg-background/95 px-4 py-2 md:py-3 backdrop-blur supports-backdrop-filter:bg-background/80">
        <div className="flex items-center gap-2 md:flex-wrap md:gap-3">
          <Button
            aria-label="Ürünlere dön"
            render={<Link href="/dashboard/admin/urunler" />}
            size="icon-sm"
            variant="ghost"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight">
                {isEdit ? product.title : "Yeni Ürün"}
              </h1>
              {isEdit && <StatusBadge active={product.is_active} />}
            </div>
            {hasUnsaved ? (
              <p className="flex items-center gap-1 text-xs text-amber-600 max-md:sr-only">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Kaydedilmemiş değişiklikler var
              </p>
            ) : (
              <p className="text-xs text-muted-foreground max-md:hidden">
                {isEdit ? "Tüm değişiklikler kaydedildi" : "Zorunlu alanlar: başlık ve fiyat"}
              </p>
            )}
          </div>
          {isEdit && product.slug && (
            <Button
              aria-label="Mağazada Gör"
              render={<Link href={`/urunler/${product.slug}`} target="_blank" />}
              size="sm"
              variant="outline"
            >
              <ExternalLink className="size-4" />
              <span className="max-md:hidden">Mağazada Gör</span>
            </Button>
          )}
          <Button
            className="h-9"
            disabled={saving || (isEdit && !hasUnsaved)}
            form={FORM_ID}
            type="submit"
          >
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? "Kaydediliyor..." : isEdit ? "Kaydet" : "Ürünü Oluştur"}
          </Button>
        </div>
        <nav aria-label="Bölümler" className="-mb-1 mt-3 flex gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <a
              className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-6 px-4 py-6">
        {!isEdit && (
          <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>
              Genel bilgiler, görseller, fiyat, stok ve SEO şimdi girilebilir.
              <strong className="font-semibold">
                {" "}
                Seçenekler (özel alanlar), varyasyonlar ve dijital dosyalar
              </strong>{" "}
              ürüne bağlı olduğu için ürün oluşturulduktan sonra eklenebilir.
            </p>
          </div>
        )}

        <form
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
          id={FORM_ID}
          noValidate
          onSubmit={onSubmit}
        >
          {/* Sol kolon: içerik */}
          <div className="flex min-w-0 flex-col gap-6">
            <SectionCard description="Ürün adı ve açıklamaları" icon={Package} id="genel" title="Genel Bilgiler">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_title">
                    Başlık <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    aria-invalid={Boolean(errors.title)}
                    id="product_title"
                    placeholder="Örn. Kablosuz Kulaklık"
                    {...form.register("title")}
                  />
                  <FieldError error={errors.title} />
                  {isEdit && product.slug && (
                    <Hint>
                      Adres: <span className="font-mono">/urunler/{product.slug}</span> · başlık
                      değişirse otomatik güncellenir
                    </Hint>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_description">Kısa Açıklama</Label>
                  <Textarea
                    id="product_description"
                    placeholder="Ürün listelerinde ve kartlarda görünen kısa açıklama"
                    rows={3}
                    {...form.register("description")}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Detaylı Açıklama</Label>
                  <Controller
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <ContentEditor
                        disabled={saving}
                        id="product_content"
                        minHeight="12rem"
                        onChange={field.onChange}
                        placeholder="Ürün detay sayfasında görünecek içerik..."
                        value={field.value ?? ""}
                      />
                    )}
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard
              description="Kapak görseli listelerde, galeri detay sayfasında görünür"
              icon={GalleryHorizontalEnd}
              id="medya"
              title="Medya"
            >
              <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_thumbnail">Kapak Görseli</Label>
                  <Controller
                    control={form.control}
                    name="thumbnail"
                    render={({ field }) => (
                      <ImageUploadField
                        disabled={saving}
                        error={errors.thumbnail?.message}
                        existingUrl={isEdit ? (product.thumbnail ?? "") : ""}
                        id="product_thumbnail"
                        onClearSelection={() => field.onChange(null)}
                        onRemoveExisting={isEdit ? () => setThumbnailRemoved(true) : undefined}
                        onSelect={(file) => {
                          const fileError = imageFileError(file);
                          if (fileError) return fileError;
                          setThumbnailRemoved(false);
                          field.onChange(file);
                          form.clearErrors("thumbnail");
                          return true;
                        }}
                        onUndoRemoveExisting={isEdit ? () => setThumbnailRemoved(false) : undefined}
                        removed={thumbnailRemoved}
                        variant="cover"
                      />
                    )}
                  />
                  <Hint>Ürün listelerinde ve kartlarda görünür. Kare (1:1) görsel önerilir.</Hint>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label>Galeri</Label>
                  {isEdit ? (
                    <>
                      <ProductGallery product={product} />
                      <Hint>Galeri değişiklikleri anında kaydedilir.</Hint>
                    </>
                  ) : (
                    <ProductStagedGallery
                      disabled={saving}
                      files={stagedGallery}
                      onChange={setStagedGallery}
                    />
                  )}
                </div>
              </div>
            </SectionCard>

            <SectionCard description="Satış fiyatı, indirim ve stok" icon={Wallet} id="fiyat-stok" title="Fiyat ve Stok">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_price">
                    Fiyat (TL) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    aria-invalid={Boolean(errors.price)}
                    id="product_price"
                    inputMode="decimal"
                    min="0.01"
                    placeholder="Örn. 2500"
                    step="0.01"
                    type="number"
                    {...form.register("price")}
                  />
                  <FieldError error={errors.price} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_discount_price">İndirimli Fiyat (TL)</Label>
                  <Input
                    aria-invalid={Boolean(errors.discount_price)}
                    id="product_discount_price"
                    inputMode="decimal"
                    min="0"
                    placeholder="Boş bırakılırsa indirim yok"
                    step="0.01"
                    type="number"
                    {...form.register("discount_price")}
                  />
                  <FieldError error={errors.discount_price} />
                  {discountRate > 0 && !errors.discount_price && (
                    <p className="text-xs font-medium text-emerald-600">
                      Müşteriye %{discountRate} indirim olarak gösterilir
                    </p>
                  )}
                </div>
                {isDigital ? (
                  <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 sm:col-span-2">
                    <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      Dijital ürünlerde stok tutulmaz ve her siparişte en fazla 1 adet satılır.
                    </p>
                  </div>
                ) : hasVariations ? (
                  <div className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2.5 sm:col-span-2">
                    <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      Bu üründe stok varyasyonlar üzerinden takip edilir.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="product_stock">Stok</Label>
                    <Input
                      aria-invalid={Boolean(errors.stock)}
                      id="product_stock"
                      inputMode="numeric"
                      min="0"
                      placeholder="Örn. 25"
                      step="1"
                      type="number"
                      {...form.register("stock")}
                    />
                    <FieldError error={errors.stock} />
                    <Hint>Varyasyon varsa stok varyasyon bazında tutulur.</Hint>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_max_purchase_quantity">Kişi Başı Alım Limiti</Label>
                  <Input
                    aria-invalid={Boolean(errors.max_purchase_quantity)}
                    id="product_max_purchase_quantity"
                    inputMode="numeric"
                    min="1"
                    placeholder="Boş bırakılırsa sınırsız"
                    step="1"
                    type="number"
                    {...form.register("max_purchase_quantity")}
                  />
                  <FieldError error={errors.max_purchase_quantity} />
                  <Hint>Bir müşterinin bu üründen toplamda alabileceği en fazla adet.</Hint>
                </div>
              </div>
            </SectionCard>

            <SectionCard description="Arama motorlarında nasıl görüneceği" icon={Search} id="seo" title="SEO">
              <div className="flex flex-col gap-4">
                <div className="rounded-xl border bg-muted/30 p-4">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Google önizlemesi</p>
                  <p className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                    …/urunler/{previewSlug}
                  </p>
                  <p className="truncate text-base text-blue-700 dark:text-blue-400">{previewTitle}</p>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{previewDescription}</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="product_seo_title">SEO Başlığı</Label>
                    <CharCounter limit={SEO_TITLE_LIMIT} value={seoTitle} />
                  </div>
                  <Input
                    id="product_seo_title"
                    placeholder="Boş bırakılırsa ürün başlığı kullanılır"
                    {...form.register("seo_title")}
                  />
                  <FieldError error={errors.seo_title} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="product_seo_description">SEO Açıklaması</Label>
                    <CharCounter limit={SEO_DESCRIPTION_LIMIT} value={seoDescription} />
                  </div>
                  <Textarea
                    id="product_seo_description"
                    placeholder="Boş bırakılırsa kısa açıklama kullanılır"
                    rows={3}
                    {...form.register("seo_description")}
                  />
                  <FieldError error={errors.seo_description} />
                  <Hint>Önerilen: başlık en fazla {SEO_TITLE_LIMIT}, açıklama en fazla {SEO_DESCRIPTION_LIMIT} karakter.</Hint>
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Sağ kolon: durum ve düzenleme */}
          <div className="flex flex-col gap-6 lg:sticky lg:top-48">
            <SectionCard icon={Settings2} title="Durum">
              <div className="flex flex-col gap-4">
                <SwitchRow
                  control={form.control}
                  description="Kapalıyken ürün mağazada satılmaz"
                  id="product_is_active"
                  label="Aktif"
                  name="is_active"
                />
                <SwitchRow
                  control={form.control}
                  description="Kapalıyken listede görünmez; detay bağlantısıyla erişilir"
                  id="product_show_in_listing"
                  label="Listelemede göster"
                  name="show_in_listing"
                />
                {!isDigital && (
                  <SwitchRow
                    control={form.control}
                    description="Her varyasyon listede ayrı ürün kartı olarak görünür"
                    id="product_show_variations_in_listing"
                    label="Varyasyonları ayrı listele"
                    name="show_variations_in_listing"
                  />
                )}
              </div>
            </SectionCard>

            <SectionCard icon={Tag} title="Düzenleme">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_type">Ürün Tipi</Label>
                  <Controller
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <select
                        className={selectClassName}
                        disabled={saving}
                        id="product_type"
                        onBlur={field.onBlur}
                        onChange={field.onChange}
                        value={field.value}
                      >
                        <option value={PRODUCT_TYPES.PHYSICAL}>Fiziksel Ürün</option>
                        <option value={PRODUCT_TYPES.DIGITAL}>Dijital Ürün</option>
                      </select>
                    )}
                  />
                  {isEdit && type !== product.type && (
                    <p className="flex items-start gap-1.5 text-xs text-amber-600">
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
                      Kaydettiğinizde varyasyon / dijital dosya bölümleri yeni tipe göre değişir.
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="product_category">Kategori</Label>
                  <Controller
                    control={form.control}
                    name="product_category_id"
                    render={({ field }) => (
                      <select
                        className={selectClassName}
                        disabled={saving}
                        id="product_category"
                        onBlur={field.onBlur}
                        onChange={field.onChange}
                        value={field.value}
                      >
                        <option value="">Kategori yok</option>
                        {categories.map((category) => (
                          <option
                            disabled={!isCategorySelectable(category)}
                            key={category.id}
                            value={category.id}
                          >
                            {category.is_active ? category.name : `${category.name} (Pasif)`}
                          </option>
                        ))}
                      </select>
                    )}
                  />
                  <FieldError error={errors.product_category_id} />
                  {hasInactiveCategory && <Hint>Pasif kategoriler seçilemez.</Hint>}
                  <Hint>
                    Kategoriler{" "}
                    <Link className="underline underline-offset-2" href="/dashboard/admin/urun-kategorileri">
                      Ürün Kategorileri
                    </Link>{" "}
                    sayfasından yönetilir.
                  </Hint>
                </div>
              </div>
            </SectionCard>
          </div>
        </form>

        {/* Ürüne bağlı bölümler: kendi kaydetme akışları vardır */}
        {isEdit ? (
          <>
            <SectionCard
              description="Renk, beden, kişiye özel not gibi müşterinin seçeceği alanlar"
              icon={Tag}
              id="secenekler"
              title="Seçenekler (Özel Alanlar)"
            >
              <ProductFields product={product} />
            </SectionCard>
            {product.type === PRODUCT_TYPES.DIGITAL ? (
              <SectionCard
                description="Satın alma sonrası müşteriye sunulacak dosyalar"
                icon={CloudDownload}
                id="dijital-dosyalar"
                title="Dijital Dosyalar"
              >
                <ProductDownloads product={product} />
              </SectionCard>
            ) : (
              <SectionCard
                description="Seçenek kombinasyonlarına göre fiyat ve stok"
                icon={SlidersHorizontal}
                id="varyasyonlar"
                title="Varyasyonlar"
              >
                <ProductVariations product={product} />
              </SectionCard>
            )}
          </>
        ) : (
          <>
            <LockedSection
              description="Renk, beden, kişiye özel not gibi müşterinin seçeceği alanlar"
              icon={Tag}
              id="secenekler"
              title="Seçenekler (Özel Alanlar)"
            />
            {isDigital ? (
              <LockedSection
                description="Satın alma sonrası müşteriye sunulacak dosyalar"
                icon={CloudDownload}
                id="dijital-dosyalar"
                title="Dijital Dosyalar"
              />
            ) : (
              <LockedSection
                description="Seçenek kombinasyonlarına göre fiyat ve stok"
                icon={SlidersHorizontal}
                id="varyasyonlar"
                title="Varyasyonlar"
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
