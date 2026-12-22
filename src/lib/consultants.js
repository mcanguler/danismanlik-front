import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import { useAuthStore } from "./auth";

export const consultantsQueryKey = ["consultants"];

function useToken() {
  return useAuthStore((state) => state.token);
}

export function normalizeConsultant(item) {
  const name =
    item.user?.name ??
    ([item.user?.first_name, item.user?.last_name].filter(Boolean).join(" ") ||
      `Danışman #${item.id}`);
  return {
    ...item,
    name,
    is_active: Boolean(item.is_active),
    certificates: normalizeMediaList(item.certificates).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    ),
    images: normalizeMediaList(item.images).sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    ),
  };
}

export function consultantKey(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object" && value !== null) {
    return value.slug ? String(value.slug) : value.id ? String(value.id) : null;
  }
  return String(value);
}

function isNumericId(value) {
  return /^\d+$/.test(String(value ?? ""));
}

function normalizeMediaList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map(normalizeMediaEntry)
    .filter(Boolean);
}

function normalizeMediaEntry(entry) {
  if (typeof entry === "string") {
    return entry.trim()
      ? { id: null, consultant_id: null, src: entry.trim(), title: null, sort_order: 0 }
      : null;
  }
  if (!entry || typeof entry !== "object") return null;
  const src =
    entry.image ?? entry.url ?? entry.file ?? entry.path ?? entry.image_path ?? null;
  if (!src) return null;
  return {
    id: entry.id ?? null,
    consultant_id: entry.consultant_id ?? null,
    image_path: entry.image_path ?? null,
    src: String(src),
    title: entry.title ?? entry.name ?? entry.caption ?? null,
    sort_order: entry.sort_order ?? 0,
  };
}

function normalizeList(payload) {
  const data = payload?.data ?? payload;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return data.map(normalizeConsultant);
}

/** Sunucu tarafında (RSC / generateMetadata) kullanılabilir veri çekici. */
export async function fetchPublicConsultants(filters = {}) {
  return normalizeList(await api.consultants(null, filters));
}

export function useConsultantsQuery(filters = {}, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...consultantsQueryKey, filters],
    queryFn: async () => normalizeList(await api.consultants(token, filters)),
    enabled: options.enabled !== false && Boolean(token),
  });
}

export function usePublicConsultantsQuery(filters = {}, options = {}) {
  return useQuery({
    queryKey: [...consultantsQueryKey, "public", filters],
    queryFn: () => fetchPublicConsultants(filters),
    enabled: options.enabled !== false,
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

/**
 * Herkese açık danışman detayı (`GET /v1/consultants/{slug}`); sertifika ve
 * galeri yalnızca bu uçta yüklü gelir. Sayısal id verilirse slug liste ucundan
 * bulunur. Danışman yoksa/pasifse `null` döner; diğer hatalar fırlatılır.
 * Sunucu tarafında (RSC / generateMetadata) da kullanılabilir.
 */
export async function fetchPublicConsultant(id) {
  let key = consultantKey(id);
  if (!key) return null;
  if (isNumericId(key)) {
    const list = await fetchPublicConsultants();
    const match = list.find((item) => String(item.id) === key) ?? null;
    if (!match?.slug) return null;
    key = String(match.slug);
  }
  try {
    const payload = await api.consultant(null, encodeURIComponent(key));
    return normalizeConsultant(payload?.data ?? payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function usePublicConsultantQuery(id, options = {}) {
  return useQuery({
    queryKey: [...consultantsQueryKey, "public", "detail", String(id)],
    queryFn: () => fetchPublicConsultant(id),
    enabled: (options.enabled ?? true) !== false && Boolean(id),
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

function normalizePublicConsultantService(item, servicesById, categoriesById) {
  const serviceId = item.service_id ?? item.service?.id ?? null;
  const service = serviceId != null ? servicesById.get(String(serviceId)) : null;
  // Hizmet ya da kategorisi pasif/yok ise ön yüzde bağlantısı açılamaz.
  if (!service || !service.is_active) return null;
  const categoryId =
    service.service_category_id ?? service.service_category?.id ?? null;
  const category =
    categoryId != null ? categoriesById.get(String(categoryId)) : null;
  if (!category || !category.is_active) return null;
  const categorySlug = category.slug || service.service_category?.slug || category.id;
  const serviceSlug = service.slug || service.id;
  return {
    id: item.id,
    service_id: service.id,
    name: service.name ?? item.service?.name ?? `Hizmet #${service.id}`,
    short_description: service.short_description ?? "",
    duration: item.duration ?? null,
    price: item.price ?? null,
    category_name: category.name ?? "",
    category_slug: String(categorySlug),
    service_slug: String(serviceSlug),
    sort_order: service.sort_order ?? 0,
  };
}

/**
 * Danışmanın verdiği aktif hizmetler (`GET /v1/consultants/{slug}/services`),
 * ön yüz bağlantısı için kategori/hizmet slug'larıyla zenginleştirilmiş halde.
 * Sunucu tarafında da kullanılabilir.
 */
export async function fetchPublicConsultantServices(slug) {
  if (!slug) return [];
  const [payload, servicesPayload, categoriesPayload] = await Promise.all([
    api.consultantServicesForConsultant(null, encodeURIComponent(String(slug))),
    api.services(null),
    api.serviceCategories(null),
  ]);
  const data = payload?.data ?? payload;
  const services = servicesPayload?.data ?? servicesPayload;
  const categories = categoriesPayload?.data ?? categoriesPayload;
  if (!Array.isArray(data) || !Array.isArray(services) || !Array.isArray(categories)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  const servicesById = new Map(
    services.map((item) => [String(item.id), { ...item, is_active: Boolean(item.is_active) }])
  );
  const categoriesById = new Map(
    categories.map((item) => [String(item.id), { ...item, is_active: Boolean(item.is_active) }])
  );
  return data
    .filter((item) => item.is_active === undefined || Boolean(item.is_active))
    .map((item) => normalizePublicConsultantService(item, servicesById, categoriesById))
    .filter(Boolean)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "tr"));
}

export function usePublicConsultantServicesQuery(slug, options = {}) {
  return useQuery({
    queryKey: [...consultantsQueryKey, "public", "services", String(slug ?? "")],
    queryFn: () => fetchPublicConsultantServices(slug),
    enabled: (options.enabled ?? true) !== false && Boolean(slug),
    initialData: options.initialData,
    staleTime: options.initialData ? 60 * 1000 : 0,
  });
}

export function useConsultantQuery(id) {
  const token = useToken();

  return useQuery({
    queryKey: [...consultantsQueryKey, consultantKey(id)],
    queryFn: async () => {
      // Single consultant detail is slug-based (`GET /v1/consultants/{slug}`);
      // numeric ids resolve to slug via the list endpoint first.
      let key = consultantKey(id);
      if (key && isNumericId(key)) {
        const list = await normalizeList(await api.consultants(token, {}));
        const match =
          list.find((item) => String(item.id) === key) ?? null;
        if (match?.slug) {
          key = match.slug;
        } else if (!match) {
          throw new ApiError("Danışman bulunamadı", 404);
        }
      }
      const payload = await api.consultant(token, key);
      return normalizeConsultant(payload?.data ?? payload);
    },
    enabled: Boolean(token && consultantKey(id)),
  });
}

export function useCreateConsultant() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (payload) => api.createConsultant(token, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}

export function useUpdateConsultant() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) => api.updateConsultant(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}

export function useDeleteConsultant() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteConsultant(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}

export function useAddConsultantCertificate(consultantId) {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (formData) =>
      api.addConsultantCertificate(token, consultantId, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}

export function useUpdateConsultantCertificate() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) =>
      api.updateConsultantCertificate(token, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}

export function useDeleteConsultantCertificate() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteConsultantCertificate(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: consultantsQueryKey });
    },
  });
}