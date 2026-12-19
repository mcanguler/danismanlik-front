import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import { useAuthStore } from "./auth";
import { ADDRESS_TYPES } from "./customers";

export const myAddressesQueryKey = ["my-addresses"];

function useToken() {
  return useAuthStore((state) => state.token);
}

const EMPTY_FIELDS = [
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

export function normalizeAddress(item) {
  if (!item || typeof item !== "object") return null;
  const normalized = {
    ...item,
    address_type: item.address_type ?? ADDRESS_TYPES.SHIPPING,
  };
  for (const field of EMPTY_FIELDS) normalized[field] = item[field] ?? "";
  return normalized;
}

/** Telefon boş ya da yalnızca ülke kodu ("+90") mu? */
export function isEmptyPhone(value) {
  return /^\+?\d{0,3}$/.test(String(value ?? "").replace(/[\s()-]/g, ""));
}

/** Boş telefonu (yalnız ülke kodu dahil) "" yapar; gerçek numaraya dokunmaz. */
export function cleanAddressPhone(value) {
  return isEmptyPhone(value) ? "" : String(value).trim();
}

/** Boş metinleri null'a çevirir; backend alanların hepsi opsiyonel. */
export function toAddressPayload(values) {
  const payload = { address_type: values.address_type };
  for (const field of EMPTY_FIELDS) {
    let value = typeof values[field] === "string" ? values[field].trim() : "";
    if (field === "phone") value = cleanAddressPhone(value);
    payload[field] = value === "" ? null : value;
  }
  return payload;
}

export function isBillingAddress(address) {
  return (
    address?.address_type === ADDRESS_TYPES.BILLING ||
    address?.address_type === ADDRESS_TYPES.BOTH
  );
}

export function isShippingAddress(address) {
  return (
    address?.address_type === ADDRESS_TYPES.SHIPPING ||
    address?.address_type === ADDRESS_TYPES.BOTH
  );
}

/** "Kadıköy / İstanbul" gibi tek satırlık konum özeti. */
export function addressLocation(address) {
  return [address?.district, address?.city, address?.postal_code, address?.country]
    .filter(Boolean)
    .join(" / ");
}

export function useMyAddressesQuery(options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: myAddressesQueryKey,
    queryFn: async () => {
      const payload = await api.myAddresses(token);
      const data = payload?.data ?? payload;
      if (!Array.isArray(data)) throw new ApiError("Beklenmeyen yanıt formatı");
      return data.map(normalizeAddress).filter(Boolean);
    },
    enabled: options.enabled !== false && Boolean(token),
  });
}

export function useSaveMyAddress() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async ({ id, values }) => {
      const payload = toAddressPayload(values);
      const response = id
        ? await api.updateMyAddress(token, id, payload)
        : await api.createMyAddress(token, payload);
      return normalizeAddress(response?.data ?? response);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: myAddressesQueryKey });
    },
  });
}

export function useDeleteMyAddress() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.deleteMyAddress(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: myAddressesQueryKey });
    },
  });
}

/**
 * Siparişe kaydedilmiş adres kopyasını okunur satırlara çevirir:
 * ad-soyad / şirket, açık adres, konum, telefon, vergi bilgisi.
 */
export function addressLines(address) {
  if (!address || typeof address !== "object") return [];
  const fullName = [address.first_name, address.last_name]
    .filter(Boolean)
    .join(" ");
  const tax = [address.tax_office, address.tax_number && `VKN ${address.tax_number}`]
    .filter(Boolean)
    .join(" · ");
  return [
    fullName,
    address.company_name,
    address.address,
    addressLocation(address),
    address.phone,
    tax,
  ].filter(Boolean);
}

/** Fatura ve teslimat kopyası aynı kayıttan mı (tek blokta gösterilir). */
export function isSameOrderAddress(a, b) {
  if (!a || !b) return false;
  if (a.id != null && b.id != null) return a.id === b.id;
  return JSON.stringify(a) === JSON.stringify(b);
}
