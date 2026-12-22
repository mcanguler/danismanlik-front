import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, ApiError } from "./api";
import { toast } from "@/components/ui/toast";
import { useAuthStore, readToken } from "./auth";
import {
  addGuestCartItem,
  hasGuestCartItems,
  isGuestCartId,
  mergeGuestCartToServer,
  readGuestCart,
  removeGuestCartItem,
  updateGuestCartItem,
} from "./guest-cart";
import {normalizeOrder, normalizeOrderDetail, ordersQueryKey} from "./orders";

export const productsQueryKey = ["products"];
export const productCategoriesQueryKey = ["product-categories"];
export const cartQueryKey = ["cart"];

export const CART_ITEM_TYPES = {
  PRODUCT: "PRODUCT",
  APPOINTMENT: "APPOINTMENT",
  SERVICE_PACKAGE: "SERVICE_PACKAGE",
  COURSE: "COURSE",
};

export const PRODUCT_TYPES = {
  PHYSICAL: "PHYSICAL",
  DIGITAL: "DIGITAL",
};

export const PRODUCT_TYPE_LABELS = {
  [PRODUCT_TYPES.PHYSICAL]: "Fiziksel Ürün",
  [PRODUCT_TYPES.DIGITAL]: "Dijital Ürün",
};

export const PRODUCT_FIELD_TYPES = {
  INPUT: "INPUT",
  SELECT: "SELECT",
  RADIO: "RADIO",
  CHECKBOX: "CHECKBOX",
};

export const PRODUCT_FIELD_TYPE_LABELS = {
  [PRODUCT_FIELD_TYPES.INPUT]: "Metin Girişi",
  [PRODUCT_FIELD_TYPES.SELECT]: "Seçim Listesi",
  [PRODUCT_FIELD_TYPES.RADIO]: "Radyo Buton",
  [PRODUCT_FIELD_TYPES.CHECKBOX]: "Onay Kutusu",
};

const OPTION_BASED_FIELD_TYPES = [
  PRODUCT_FIELD_TYPES.SELECT,
  PRODUCT_FIELD_TYPES.RADIO,
  PRODUCT_FIELD_TYPES.CHECKBOX,
];

export function isOptionBasedFieldType(type) {
  return OPTION_BASED_FIELD_TYPES.includes(type);
}

/**
 * Satın alınabilir kalan adet. `null` = sınırsız.
 * Frontend UX amaçlıdır; asıl kontrol backend'dedir.
 */
export function remainingPurchaseQuantity({
  product,
  cartItems = [],
  orders = [],
  ignoreCartItemId = null,
} = {}) {
  const limit = product?.max_purchase_quantity;
  if (limit == null || Number.isNaN(Number(limit))) return null;
  const productId = product?.id ?? product?.product_id ?? null;
  if (productId == null) return Number(limit);

  const purchased = (orders ?? []).reduce((sum, order) => {
    const status = order?.status;
    if (status !== "PAID" && status !== "PENDING") return sum;
    return (
      sum +
      (order.items ?? []).reduce((inner, item) => {
        const isProduct =
          (item.itemType ?? item.item_type) === CART_ITEM_TYPES.PRODUCT;
        const itemProductId = item.item_id ?? item.product_id;
        if (!isProduct || String(itemProductId) !== String(productId)) {
          return inner;
        }
        return inner + Number(item.quantity ?? 0);
      }, 0)
    );
  }, 0);

  const inCart = (cartItems ?? []).reduce((sum, item) => {
    if (ignoreCartItemId != null && String(item.id) === String(ignoreCartItemId)) {
      return sum;
    }
    const isProduct = (item.item_type ?? CART_ITEM_TYPES.PRODUCT) === CART_ITEM_TYPES.PRODUCT;
    const itemProductId = item.product_id ?? item.product?.id ?? item.item_id;
    if (!isProduct || String(itemProductId) !== String(productId)) return sum;
    return sum + Number(item.quantity ?? 0);
  }, 0);

  return Math.max(0, Number(limit) - purchased - inCart);
}

/**
 * Ürün tipine ve stoğa göre tek kalemde seçilebilecek en yüksek adet.
 * Dijital ürün: 1. Fiziksel ürün: stok (varyasyon varsa varyasyon stoğu).
 * Stok bilinmiyorsa `null` (sınır yok; backend yine kontrol eder).
 */
export function productQuantityCap({ product, variation = null } = {}) {
  if (product?.type === PRODUCT_TYPES.DIGITAL) return 1;
  const stock = variation?.stock ?? product?.stock;
  if (stock == null || Number.isNaN(Number(stock))) return null;
  return Math.max(0, Number(stock));
}

/**
 * "Varyasyonları listeleme sayfasında göster" açık ürünlerde her aktif
 * varyasyonu ayrı bir liste kartına dönüştürür. Kart, varyasyonun fiyat ve
 * stoğunu taşır; detay bağlantısı varyasyonu seçili açar.
 */
export function expandListingProducts(products = []) {
  return products.flatMap((product) => {
    const variations = (product.variations ?? []).filter(
      (variation) => variation && variation.is_active !== false
    );
    if (
      !product.show_variations_in_listing ||
      product.type === PRODUCT_TYPES.DIGITAL ||
      variations.length === 0
    ) {
      return [product];
    }
    const fieldsById = new Map(
      (product.fields ?? []).map((field) => [String(field.id), field])
    );
    const baseHref = `/urunler/${product.slug || product.id}`;
    return variations.map((variation) => {
      const labels = (variation.options ?? [])
        .map((option) => option.label)
        .filter(Boolean);
      const selectedOptions = {};
      for (const option of variation.options ?? []) {
        const field = fieldsById.get(String(option.product_field_id));
        if (!field || !isOptionBasedFieldType(field.type)) continue;
        if (field.type === PRODUCT_FIELD_TYPES.CHECKBOX) {
          selectedOptions[field.key] = [
            ...(selectedOptions[field.key] ?? []),
            Number(option.id),
          ];
        } else {
          selectedOptions[field.key] = Number(option.id);
        }
      }
      const price = variation.price ?? product.price;
      const effective = variation.effective_price ?? price;
      return {
        ...product,
        title: labels.length > 0 ? `${product.title} - ${labels.join(" / ")}` : product.title,
        price,
        discount_price: variation.discount_price ?? null,
        effective_price: effective,
        has_discount:
          variation.discount_price != null && Number(effective) < Number(price),
        stock: variation.stock,
        listing_key: `${product.id}-v${variation.id}`,
        listing_href: `${baseHref}?varyasyon=${variation.id}`,
        listing_variation: variation,
        listing_selected_options:
          Object.keys(selectedOptions).length > 0 ? selectedOptions : null,
      };
    });
  });
}

/** Liste kartından sepete ekleme isteği (varyasyon kartı dahil). */
export function listingCartInput(product) {
  const variation = product.listing_variation ?? null;
  return {
    product_id: product.id,
    quantity: 1,
    ...(variation ? { variation_id: variation.id } : {}),
    ...(product.listing_selected_options
      ? { selected_options: product.listing_selected_options }
      : {}),
    _snapshot: {
      unitPrice: Number(product.effective_price ?? 0),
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
      variation: variation
        ? { id: variation.id, sku: variation.sku, stock: variation.stock ?? null }
        : null,
    },
  };
}

/** Stok/tip sınırı ile alım limitinden küçük olanı (null = sınırsız). */
export function minQuantityLimit(...limits) {
  const values = limits.filter((value) => value != null);
  return values.length > 0 ? Math.min(...values) : null;
}

export function formatSelectedOptionValue(field, value) {
  if (value == null || value === "") return null;
  if (!isOptionBasedFieldType(field?.type)) {
    const text = String(value).trim();
    return text || null;
  }
  const options = field?.options ?? [];
  const ids = Array.isArray(value) ? value : [value];
  const labels = ids
    .map((id) => options.find((option) => String(option.id) === String(id))?.label)
    .filter(Boolean);
  return labels.length > 0 ? labels.join(", ") : ids.map(String).join(", ");
}

export function cartItemSelectedFields(item) {
  const product = item?.product;
  const fields = Array.isArray(product?.fields) ? product.fields : [];
  const selected = item?.selected_options;
  if (!selected || typeof selected !== "object") return [];
  return fields
    .map((field) => {
      const raw = selected[field.key];
      const display = formatSelectedOptionValue(field, raw);
      if (!display) return null;
      return { key: field.key, name: field.name, value: display };
    })
    .filter(Boolean);
}

function useToken() {
  return useAuthStore((state) => state.token);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export function normalizeProductFieldOption(item) {
  if (!item || typeof item !== "object") return null;
  return {
    ...item,
    label: item.label ?? "",
    sort_order: item.sort_order ?? 0,
  };
}

export function normalizeProductField(item) {
  if (!item || typeof item !== "object") return null;
  const options = asArray(item.options)
    .map(normalizeProductFieldOption)
    .filter(Boolean);
  return {
    ...item,
    name: item.name ?? "",
    key: item.key ?? "",
    type: item.type ?? PRODUCT_FIELD_TYPES.INPUT,
    is_required: Boolean(item.is_required),
    sort_order: item.sort_order ?? 0,
    options,
  };
}

export function normalizeProductImage(item) {
  if (!item || typeof item !== "object") return null;
  return {
    ...item,
    image: item.image ?? "",
    sort_order: item.sort_order ?? 0,
  };
}

export function normalizeProductVariation(item) {
  if (!item || typeof item !== "object") return null;
  const options = asArray(item.options).filter(
    (option) => option && typeof option === "object"
  );
  const sortedOptions = [...options].sort((a, b) =>
    String(a.label ?? "").localeCompare(String(b.label ?? ""), "tr")
  );
  return {
    ...item,
    sku: item.sku ?? "",
    price: item.price ?? null,
    discount_price: item.discount_price ?? null,
    effective_price: item.effective_price ?? null,
    has_discount: Boolean(item.has_discount),
    stock: item.stock ?? 0,
    is_active: Boolean(item.is_active),
    sort_order: item.sort_order ?? 0,
    options: sortedOptions,
  };
}

export function normalizeProductDownload(item) {
  if (!item || typeof item !== "object") return null;
  return {
    ...item,
    title: item.title ?? "",
    sort_order: item.sort_order ?? 0,
    is_active: Boolean(item.is_active),
  };
}

export function normalizeProductCategory(item) {
  if (!item || typeof item !== "object") return null;
  return {
    ...item,
    name: item.name ?? "",
    slug: item.slug ?? "",
    image: item.image ?? "",
    seo_title: item.seo_title ?? "",
    seo_description: item.seo_description ?? "",
    is_active: Boolean(item.is_active),
    sort_order: item.sort_order ?? 0,
  };
}

export function normalizeProduct(item) {
  if (!item || typeof item !== "object") return null;
  const gallery = asArray(item.gallery)
    .map(normalizeProductImage)
    .filter(Boolean)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const fields = asArray(item.fields)
    .map(normalizeProductField)
    .filter(Boolean);
  const variations = asArray(item.variations)
    .map(normalizeProductVariation)
    .filter(Boolean);
  const downloads = asArray(item.downloads)
    .map(normalizeProductDownload)
    .filter(Boolean)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return {
    ...item,
    type: item.type ?? PRODUCT_TYPES.PHYSICAL,
    title: item.title ?? "",
    slug: item.slug ?? "",
    description: item.description ?? "",
    content: item.content ?? "",
    thumbnail: item.thumbnail ?? "",
    price: item.price ?? null,
    discount_price: item.discount_price ?? null,
    effective_price: item.effective_price ?? null,
    has_discount: Boolean(item.has_discount),
    stock: item.stock ?? 0,
    max_purchase_quantity:
      item.max_purchase_quantity == null
        ? null
        : Number(item.max_purchase_quantity),
    seo_title: item.seo_title ?? "",
    seo_description: item.seo_description ?? "",
    is_active: Boolean(item.is_active),
    show_variations_in_listing: Boolean(item.show_variations_in_listing),
    show_in_listing:
      item.show_in_listing === undefined
        ? true
        : Boolean(item.show_in_listing),
    product_category_id: item.product_category_id ?? null,
    category:
      item.category && typeof item.category === "object"
        ? {
            id: item.category.id,
            name: item.category.name ?? "",
            slug: item.category.slug ?? "",
          }
        : null,
    gallery,
    fields,
    variations,
    downloads,
    isDigital: item.type === PRODUCT_TYPES.DIGITAL,
    optionBasedFields: fields.filter((field) =>
      isOptionBasedFieldType(field.type)
    ),
  };
}

export function normalizeProductDetail(payload) {
  const product = normalizeProduct(payload?.data ?? payload);
  if (!product) throw new ApiError("Beklenmeyen yanıt formatı");
  // Kayıt yanıtındaki engellemeyen uyarılar (ör. yer tutucu SEO metni).
  if (Array.isArray(payload?.warnings)) product.warnings = payload.warnings;
  return product;
}

/** Kayıt yanıtındaki `warnings` varsa uyarı toast'ı gösterir. */
export function notifySaveWarnings(result) {
  const warnings = Array.isArray(result?.warnings) ? result.warnings : [];
  const messages = [...new Set(warnings.map((w) => w?.message).filter(Boolean))];
  if (messages.length === 0) return;
  toast.add({
    title: "Uyarı",
    description: messages.join(" "),
    type: "warning",
  });
}

function normalizePaginated(payload, normalizeItem) {
  const data = payload?.data;
  const meta = payload?.meta ?? null;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return {
    items: data.map(normalizeItem).filter(Boolean),
    meta: meta
      ? {
          currentPage: meta.current_page ?? 1,
          lastPage: meta.last_page ?? 1,
          perPage: meta.per_page ?? data.length,
          total: meta.total ?? data.length,
        }
      : null,
  };
}

function normalizeList(payload) {
  const data = payload?.data ?? payload;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return data.map(normalizeProductDetail).filter(Boolean);
}

export function productDetailQueryKey(id) {
  return [...productsQueryKey, "detail", String(id)];
}

export function useAdminProductsQuery(params = {}, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...productsQueryKey, "list", params],
    queryFn: async () =>
      normalizePaginated(await api.adminProducts(token, params), normalizeProduct),
    enabled: options.enabled !== false && Boolean(token),
    placeholderData: keepPreviousData,
  });
}

export function useAdminProductQuery(id, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: productDetailQueryKey(id),
    queryFn: async () =>
      normalizeProductDetail(await api.adminProduct(token, id)),
    enabled: options.enabled !== false && Boolean(token && id),
    retry: false,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async (payload) =>
      normalizeProductDetail(await api.createProduct(token, payload)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    // Yanıt `{ data: {...} }` sarmalı ile gelebilir; formlar düz ürün nesnesi bekler.
    mutationFn: async ({ id, payload }) => {
      const response = await api.updateProduct(token, id, payload);
      return normalizeProductDetail(response);
    },
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
      queryClient.invalidateQueries({ queryKey: productDetailQueryKey(id) });
    },
  });
}

export function useDeleteProduct() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProduct(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useAddProductGalleryImage(productId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (formData) =>
      api.addProductGalleryImage(token, productId, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

/**
 * Ürün oluşturulurken sıraya alınan galeri görsellerini, seçilen sırayla
 * (sort_order) tek tek yükler. Başarısız dosyaların adlarını döndürür.
 */
export function useUploadProductGallery() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async ({ productId, files }) => {
      const failed = [];
      for (const [index, file] of files.entries()) {
        const formData = new FormData();
        formData.append("image", file);
        formData.append("sort_order", String(index));
        try {
          await api.addProductGalleryImage(token, productId, formData);
        } catch {
          failed.push(file.name);
        }
      }
      return { failed };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useUpdateProductGalleryImage() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateProductGalleryImage(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteProductGalleryImage() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductGalleryImage(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useCreateProductField(productId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (payload) =>
      api.createProductField(token, productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useUpdateProductField() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) => api.updateProductField(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteProductField() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductField(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useCreateProductFieldOption(fieldId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (payload) =>
      api.createProductFieldOption(token, fieldId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

/**
 * Alan/seçenek silme onayı için etkilenecek varyasyonları getirir (dry_run).
 * kind: "field" | "option"
 */
export function useProductDeletePreview(kind, id) {
  const token = useToken();

  return useQuery({
    queryKey: [...productsQueryKey, "delete-preview", kind, id],
    queryFn: async () => {
      const payload =
        kind === "field"
          ? await api.previewDeleteProductField(token, id)
          : await api.previewDeleteProductFieldOption(token, id);
      return {
        count: Number(payload?.variations_count ?? 0),
        variations: Array.isArray(payload?.variations) ? payload.variations : [],
      };
    },
    enabled: Boolean(token && id),
    gcTime: 0,
    retry: false,
  });
}

export function useUpdateProductFieldOption() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateProductFieldOption(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteProductFieldOption() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductFieldOption(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useProductVariationsQuery(productId, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...productsQueryKey, "variations", String(productId)],
    queryFn: async () =>
      normalizeList(await api.productVariations(token, productId)),
    enabled: options.enabled !== false && Boolean(token && productId),
  });
}

export function useCreateProductVariation(productId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (payload) =>
      api.createProductVariation(token, productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useUpdateProductVariation() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateProductVariation(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteProductVariation() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductVariation(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useProductDownloadsQuery(productId, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...productsQueryKey, "downloads", String(productId)],
    queryFn: async () =>
      normalizeList(await api.productDownloads(token, productId)),
    enabled: options.enabled !== false && Boolean(token && productId),
  });
}

export function useAddProductDownload(productId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ formData, onProgress }) =>
      api.uploadProductDownload(token, productId, formData, onProgress),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useUpdateProductDownload() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateProductDownload(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteProductDownload() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductDownload(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function variationOptionIds(variation) {
  return asArray(variation?.options)
    .map((option) => option.id)
    .sort((a, b) => a - b)
    .join(",");
}

export function variationOptionsLabel(variation) {
  const labels = asArray(variation?.options)
    .map((option) => option.label)
    .filter(Boolean);
  return labels.length > 0 ? labels.join(" / ") : "—";
}

function normalizeCategoryList(payload) {
  const data = payload?.data ?? payload;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return data.map(normalizeProductCategory).filter(Boolean);
}

export function useProductCategoriesQuery(filters = {}, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...productCategoriesQueryKey, filters],
    queryFn: async () =>
      normalizeCategoryList(await api.productCategories(token, filters)),
    enabled: options.enabled !== false && Boolean(token),
  });
}

export function useProductCategoryQuery(id, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...productCategoriesQueryKey, id],
    queryFn: async () => {
      const payload = await api.productCategory(token, id);
      return normalizeProductCategory(payload?.data ?? payload);
    },
    enabled: options.enabled !== false && Boolean(token && id),
    retry: false,
  });
}

export function usePublicProductCategoriesQuery(filters = {}, options = {}) {
  return useQuery({
    queryKey: [...productCategoriesQueryKey, "public", filters],
    queryFn: () => fetchPublicProductCategories(filters),
    enabled: options.enabled !== false,
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

export function useCreateProductCategory() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (payload) => api.createProductCategory(token, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productCategoriesQueryKey });
    },
  });
}

export function useUpdateProductCategory() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateProductCategory(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productCategoriesQueryKey });
    },
  });
}

export function useDeleteProductCategory() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteProductCategory(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productCategoriesQueryKey });
      queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

/** Sunucu tarafında (RSC / generateMetadata) kullanılabilir veri çekiciler. */
export async function fetchPublicProducts(params = {}) {
  const payload = await api.publicProducts(params);
  const data = payload?.data;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return data.map(normalizeProduct).filter(Boolean);
}

export async function fetchPublicProduct(id) {
  return normalizeProductDetail(await api.publicProduct(id));
}

export async function fetchPublicProductCategories(filters = {}) {
  return normalizeCategoryList(await api.productCategories(null, filters));
}

export function usePublicProductsQuery(params = {}, options = {}) {
  return useQuery({
    queryKey: [...productsQueryKey, "public", params],
    queryFn: () => fetchPublicProducts(params),
    enabled: options.enabled !== false,
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

export function usePublicProductQuery(id, options = {}) {
  return useQuery({
    queryKey: [...productsQueryKey, "public", "detail", String(id)],
    queryFn: () => fetchPublicProduct(id),
    enabled: (options.enabled ?? true) !== false && Boolean(id),
    retry: false,
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

function normalizeCartCoupon(value) {
  if (!value || typeof value !== "object") return null;
  return {
    code: value.code ?? "",
    discount: Number(value.discount ?? 0),
  };
}

export function normalizeCartPayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  const data = Array.isArray(payload.data)
    ? payload.data
    : asArray(payload.data?.items ?? payload.items);
  const meta = payload.meta ?? payload.data?.meta ?? {};
  return {
    items: data.filter((item) => item && typeof item === "object"),
    meta: {
      count: Number(meta.count ?? data.length),
      subtotal: Number(meta.subtotal ?? 0),
      discount: Number(meta.discount ?? 0),
      total: Number(meta.total ?? 0),
      coupon: normalizeCartCoupon(meta.coupon),
      // Sepette fiziksel ürün varsa teslimat adresi seçimi zorunludur.
      requires_shipping:
        typeof meta.requires_shipping === "boolean"
          ? meta.requires_shipping
          : cartRequiresShipping(data),
    },
  };
}

/** Sepette fiziksel ürün var mı (backend meta.requires_shipping ile aynı kural). */
export function cartRequiresShipping(items) {
  return (items ?? []).some(
    (item) =>
      (item?.item_type ?? "PRODUCT") === "PRODUCT" &&
      String(item?.product?.type ?? "").toUpperCase() === "PHYSICAL"
  );
}

/**
 * Sepet sorgusu misafir ve kullanıcı sepetlerini ayrı anahtarlarda tutar.
 * Böylece oturum durumu değiştiğinde bayat misafir verisi kullanıcıya
 * gösterilmez (sepet/API senkronizasyon kaymasının ana kaynağı buydu).
 */
export function cartQueryKeyFor(token) {
  return [...cartQueryKey, token ? "user" : "guest"];
}

export function useCartQuery(options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: cartQueryKeyFor(token),
    queryFn: async () => {
      if (!token) return readGuestCart();
      // Misafirken eklenen (ya da oturum kurulurken yarışa giren) öğeleri
      // sunucu sepetine aktar, sonra güncel sepeti oku.
      if (hasGuestCartItems()) {
        await mergeGuestCartToServer(token);
      }
      return normalizeCartPayload(await api.publicCart(token));
    },
    enabled: options.enabled !== false,
  });
}

export function useAddCartItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input) => {
      const { _snapshot: snapshot, ...payload } = input ?? {};
      // Oturum henüz yüklenmediyse (ilk render) bile localStorage'daki
      // token'ı kullan: ekleme yanlışlıkla misafir sepetine düşmesin.
      const token = useAuthStore.getState().token ?? readToken();
      if (!token) {
        return addGuestCartItem(payload, snapshot);
      }
      return api.createCartItem(token, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useUpdateCartItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, quantity }) => {
      if (isGuestCartId(id)) {
        updateGuestCartItem(id, quantity);
        return null;
      }
      const token = useAuthStore.getState().token ?? readToken();
      if (!token) {
        updateGuestCartItem(id, quantity);
        return null;
      }
      return api.updateCartItem(token, id, { quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useDeleteCartItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      if (isGuestCartId(id)) {
        removeGuestCartItem(id);
        return null;
      }
      const token = useAuthStore.getState().token ?? readToken();
      if (!token) {
        removeGuestCartItem(id);
        return null;
      }
      return api.deleteCartItem(token, id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useApplyCartCoupon() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async (code) => {
      const normalized = String(code ?? "").trim().toUpperCase();
      if (!normalized) {
        throw new ApiError("Kupon kodu girin");
      }
      return normalizeCartPayload(await api.applyCartCoupon(token, normalized));
    },
    onSuccess: (data) => {
      queryClient.setQueryData(cartQueryKeyFor(token), data);
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useRemoveCartCoupon() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async () =>
      normalizeCartPayload(await api.removeCartCoupon(token)),
    onSuccess: (data) => {
      queryClient.setQueryData(cartQueryKeyFor(token), data);
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useCheckoutCart() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async (payload) => {
      const currentToken = useAuthStore.getState().token ?? token;
      // Görünen sepet ile sunucu sepeti ayrışmasın diye ödeme öncesi
      // bekleyen misafir sepeti öğelerini sunucuya aktar.
      if (currentToken && hasGuestCartItems()) {
        await mergeGuestCartToServer(currentToken);
      }
      const response = await api.checkoutCart(currentToken, payload);
      const normalized = normalizeOrder(response?.data ?? response);
      if (!normalized) throw new ApiError("Beklenmeyen yanıt formatı");
      return normalized;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cartQueryKey });
      queryClient.invalidateQueries({ queryKey: ordersQueryKey });
    },
  });
}
