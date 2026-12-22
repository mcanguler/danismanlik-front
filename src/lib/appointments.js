import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { keepPreviousData } from "@tanstack/react-query";
import { api, ApiError } from "./api";
import { useAuthStore } from "./auth";
import {format} from "date-fns";
import {
  customerServicePackagesQueryKey,
  myServicePackagesQueryKey,
} from "./service-packages";

export const appointmentsQueryKey = ["appointments"];

export const APPOINTMENT_STATUSES = {
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
};

export const APPOINTMENT_STATUS_LABELS = {
  [APPOINTMENT_STATUSES.PENDING]: "Beklemede",
  [APPOINTMENT_STATUSES.CONFIRMED]: "Onaylandı",
  [APPOINTMENT_STATUSES.COMPLETED]: "Tamamlandı",
  [APPOINTMENT_STATUSES.CANCELLED]: "İptal Edildi",
};

export const APPOINTMENT_STATUS_BADGE_CLASSES = {
  [APPOINTMENT_STATUSES.PENDING]:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  [APPOINTMENT_STATUSES.CONFIRMED]:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  [APPOINTMENT_STATUSES.COMPLETED]:
    "bg-muted text-muted-foreground",
  [APPOINTMENT_STATUSES.CANCELLED]:
    "bg-destructive/10 text-destructive",
};

const CONFLICT_MESSAGE = "Slot artık müsait değil, lütfen yeniden deneyin.";

export const PAYMENT_STATUSES = {
  AWAITING_PAYMENT: "awaiting_payment",
  PAID: "paid",
  NOT_REQUIRED: "not_required",
};

/**
 * P06-B10: "Beklemede" durumunu ödeme/onay ayrımıyla gösterir.
 * Ödemesi beklenen randevu "Ödeme Bekleniyor", diğerleri "Onay Bekliyor".
 */
export function appointmentStatusLabel(appointment) {
  const status = appointment?.status;
  if (status === APPOINTMENT_STATUSES.PENDING) {
    return appointment?.paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT
      ? "Ödeme Bekleniyor"
      : "Onay Bekliyor";
  }
  return APPOINTMENT_STATUS_LABELS[status] ?? status ?? "";
}

/** Danışman/yöneticinin onayını bekleyen (ödeme beklemeyen) randevu mu? */
export function needsApproval(appointment) {
  return (
    appointment?.status === APPOINTMENT_STATUSES.PENDING &&
    appointment?.paymentStatus !== PAYMENT_STATUSES.AWAITING_PAYMENT
  );
}

/** Müşterinin ödemesini bekleyen randevu mu? */
export function awaitingPayment(appointment) {
  return (
    appointment?.status === APPOINTMENT_STATUSES.PENDING &&
    appointment?.paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT
  );
}

/**
 * P05-B09 / P06-B01: Durum geçiş kuralları (backend ile aynı matris).
 * PENDING → CONFIRMED, CANCELLED · CONFIRMED → COMPLETED (saat geldiyse),
 * CANCELLED · COMPLETED ve CANCELLED son durumdur. Mevcut durum her zaman
 * listede kalır (yalnız not düzenlemek için).
 */
export function allowedAppointmentStatuses(appointment, now = Date.now()) {
  const current = appointment?.status ?? APPOINTMENT_STATUSES.PENDING;
  const startMs = appointment?.startAt
    ? new Date(appointment.startAt).getTime()
    : Number.NaN;
  const started = Number.isFinite(startMs) && startMs <= now;
  const awaitingPayment =
    appointment?.paymentStatus === PAYMENT_STATUSES.AWAITING_PAYMENT;

  switch (current) {
    case APPOINTMENT_STATUSES.PENDING:
      return [
        APPOINTMENT_STATUSES.PENDING,
        ...(awaitingPayment ? [] : [APPOINTMENT_STATUSES.CONFIRMED]),
        APPOINTMENT_STATUSES.CANCELLED,
      ];
    case APPOINTMENT_STATUSES.CONFIRMED:
      return [
        APPOINTMENT_STATUSES.CONFIRMED,
        ...(started ? [APPOINTMENT_STATUSES.COMPLETED] : []),
        APPOINTMENT_STATUSES.CANCELLED,
      ];
    default:
      return [current];
  }
}

function useToken() {
  return useAuthStore((state) => state.token);
}

function timeOf(value) {
  const value_ = String(value ?? "");
  if (/^\d{2}:\d{2}/.test(value_)) return value_.slice(0, 5);
  if (value_.length >= 16 && (value_[10] === "T" || value_[10] === " ")) {
    return value_.slice(11, 16);
  }
  return value_;
}

function hasDatePart(value) {
  const value_ = String(value ?? "");
  return value_.includes("T") || value_.includes(" ");
}

function datePartOf(value) {
  const value_ = String(value ?? "").replace("T", " ");
  return value_.includes(" ") ? value_.slice(0, value_.indexOf(" ")) : "";
}

function normalizeSlot(slot, date) {
  if (typeof slot === "string") {
    const time = timeOf(slot);
    if (hasDatePart(slot)) {
      return { start: time, end: null, label: time };
    }
    return { start: time, end: null, label: time };
  }
  if (!slot || typeof slot !== "object") return null;
  const start = slot.start_at ?? slot.start ?? slot.start_time ?? slot.from ?? null;
  const end = slot.end_at ?? slot.end ?? slot.end_time ?? slot.to ?? null;
  if (!start) return null;
  const startTime = timeOf(start);
  const endTime = end ? timeOf(end) : null;
  return {
    start: startTime,
    end: endTime,
    label: endTime ? `${startTime} - ${endTime}` : startTime,
    // P06-B14: panel (açık) müsaitlik yanıtında mesai dışı slot işareti
    outsideSchedule: slot.outside_schedule === true,
  };
}

function normalizeSlots(payload) {
  const data = payload?.data ?? payload;
  const slots = Array.isArray(data)
    ? data
    : Array.isArray(data?.slots)
      ? data.slots
      : Array.isArray(data?.availability)
        ? data.availability
        : null;
  if (slots === null) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  const seen = new Set();
  const result = [];
  for (const raw of slots) {
    const slot = normalizeSlot(raw);
    if (!slot || seen.has(slot.start)) continue;
    seen.add(slot.start);
    result.push(slot);
  }
  return result.sort((a, b) =>
    a.start < b.start ? -1 : a.start > b.start ? 1 : 0
  );
}

export function useAvailabilityQuery({ consultantId, serviceId, date }, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [
      ...appointmentsQueryKey,
      "availability",
      consultantId,
      serviceId,
      date,
    ],
    queryFn: async () =>
      normalizeSlots(
        await api.availability(token, consultantId, {
          service_id: serviceId,
          date,
        })
      ),
    enabled:
      options.enabled !== false && Boolean(consultantId && serviceId && date),
    staleTime: 30 * 1000,
    retry: false,
  });
}

/**
 * Availability yanıtındaki `working_days` alanı (ISO gün numaraları:
 * 1 = Pazartesi … 7 = Pazar). Alan yoksa null döner (eski davranış).
 */
export function workingDaysFrom(payload) {
  const raw = payload?.data?.working_days ?? payload?.working_days;
  if (!Array.isArray(raw)) return null;
  const days = raw
    .map(Number)
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7);
  return days;
}

/**
 * Takvimde çalışma günü olmayan günleri pasifleştirmek için danışmanın
 * çalışma günlerini (bugünün availability yanıtından) çeker.
 * Hata ya da alan yoksa `data` null olur.
 */
export function useWorkingDaysQuery({ consultantId, serviceId }, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [
      ...appointmentsQueryKey,
      "working-days",
      consultantId,
      serviceId,
    ],
    queryFn: async () => {
      try {
        return workingDaysFrom(
          await api.availability(token, consultantId, {
            service_id: serviceId,
            date: todayIso(),
          })
        );
      } catch {
        return null;
      }
    },
    enabled: options.enabled !== false && Boolean(consultantId && serviceId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useOpenAvailabilityQuery({ consultantId, serviceId, date }, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [
      ...appointmentsQueryKey,
      "availability-open",
      consultantId,
      serviceId,
      date,
    ],
    queryFn: async () =>
      normalizeSlots(
        await api.availabilityOpen(token, consultantId, {
          service_id: serviceId,
          date,
        })
      ),
    enabled: options.enabled !== false && Boolean(consultantId && serviceId && date),
    staleTime: 30 * 1000,
    retry: false,
  });
}

function personName(person) {
  if (!person || typeof person !== "object") return null;
  if (person.name) return person.name;
  const full = [person.first_name, person.last_name]
    .filter(Boolean)
    .join(" ");
  return full || null;
}

const CONSENT_STAMP_PATTERN = /\s*\[contract_accepted:[^\]]*\]/g;

/**
 * P06-B11: Backend sözleşme onayını nota "[contract_accepted:…]" damgası
 * olarak ekliyor. Ekranda damga gösterilmez; düzenlemede korunması için
 * ayrı döndürülür.
 */
export function splitConsentStamp(notes) {
  const value = String(notes ?? "");
  const stamps = value.match(CONSENT_STAMP_PATTERN) ?? [];
  return {
    text: value.replace(CONSENT_STAMP_PATTERN, "").trim(),
    stamp: stamps.map((stamp) => stamp.trim()).join(" "),
  };
}

function normalizeAppointment(item) {
  if (!item || typeof item !== "object") return null;
  const customer = item.customer ?? null;
  const consultant = item.consultant ?? null;
  const service =
    item.service ?? item.consultant_service?.service ?? null;
  return {
    ...item,
    status: item.status ?? APPOINTMENT_STATUSES.PENDING,
    customerName:
      personName(customer) ?? item.customer_name ?? `Müşteri #${item.customer_id ?? "?"}`,
    consultantName:
      personName(consultant) ??
      item.consultant_name ??
      `Danışman #${item.consultant_id ?? "?"}`,
    serviceName: service?.name ?? item.service_name ?? null,
    startAt: item.start_at ?? null,
    endAt: item.end_at ?? null,
    notes: item.notes ?? "",
    notesDisplay: splitConsentStamp(item.notes).text,
    customerId: customer?.id ?? item.customer_id ?? null,
    consultantId: consultant?.id ?? item.consultant_id ?? null,
    orderId: item.order_id ?? null,
    paymentUrl: item.payment_url ?? null,
    // P06-B01/B10: "awaiting_payment" | "paid" | "not_required" | null
    paymentStatus: item.payment_status ?? null,
    // P06-B02: ödenmemiş müşteri randevusunun son ödeme anı (ISO) ya da null
    paymentDueAt: item.payment_due_at ?? null,
    // P05-B08: randevuya özel görüşme bağlantısı (yalnız panel kullanıcılarına
    // döner) ve müşteriye gönderilen etkin bağlantı (özel ya da genel ayar).
    meetingUrl: item.meeting_url ?? null,
    effectiveMeetingUrl: item.effective_meeting_url ?? item.meeting_url ?? null,
    cancelReason: item.cancel_reason ?? null,
  };
}

export const APPOINTMENT_CANCEL_REASON_LABELS = {
  payment_timeout: "Ödeme süresi dolduğu için randevu iptal edildi",
  order_cancelled: "Sipariş iptal edildiği için randevu iptal edildi",
};

export function appointmentCancelReasonLabel(appointment) {
  if (appointment?.status !== "CANCELLED") return null;
  return APPOINTMENT_CANCEL_REASON_LABELS[appointment?.cancelReason] ?? null;
}

function normalizeAppointmentList(payload) {
  const data = payload?.data ?? payload;
  if (!Array.isArray(data)) {
    throw new ApiError("Beklenmeyen yanıt formatı");
  }
  return data.map(normalizeAppointment).filter(Boolean);
}

export function useAppointmentsQuery(params = {}, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...appointmentsQueryKey, "list", params],
    queryFn: async () =>
      normalizeAppointmentList(await api.appointments(token, params)),
    enabled: options.enabled !== false && Boolean(token),
    retry: false,
  });
}

export function useAdminAppointmentsQuery(params = {}, options = {}) {
  const token = useToken();

  return useQuery({
    queryKey: [...appointmentsQueryKey, "admin", params],
    queryFn: async () => {
      const payload = await api.adminAppointments(token, params);
      const data = payload?.data ?? payload;
      const meta = payload?.meta ?? null;
      if (!Array.isArray(data)) {
        throw new ApiError("Beklenmeyen yanıt formatı");
      }
      return {
        items: data.map(normalizeAppointment).filter(Boolean),
        meta: meta
          ? {
              currentPage: meta.current_page ?? 1,
              lastPage: meta.last_page ?? 1,
              perPage: meta.per_page ?? data.length,
              total: meta.total ?? data.length,
            }
          : null,
      };
    },
    enabled: options.enabled !== false && Boolean(token),
    placeholderData: keepPreviousData,
  });
}

export function useAppointmentQuery(id) {
  const token = useToken();

  return useQuery({
    queryKey: [...appointmentsQueryKey, "detail", String(id)],
    queryFn: async () => {
      const payload = await api.appointment(token, id);
      const appointment = normalizeAppointment(payload?.data ?? payload);
      if (!appointment) throw new ApiError("Randevu bulunamadı", 404);
      return appointment;
    },
    enabled: Boolean(token && id),
    retry: false,
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: async (payload) => {
      const response = await api.createAppointment(token, payload);
      const appointment = normalizeAppointment(response?.data ?? response);
      if (!appointment) throw new ApiError("Beklenmeyen yanıt formatı");
      return appointment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentsQueryKey });
      queryClient.invalidateQueries({ queryKey: myServicePackagesQueryKey });
      queryClient.invalidateQueries({
        queryKey: customerServicePackagesQueryKey,
      });
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: ({ id, payload }) => api.updateAppointment(token, id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: appointmentsQueryKey });
      if (variables?.id !== undefined) {
        queryClient.invalidateQueries({
          queryKey: [...appointmentsQueryKey, "detail", String(variables.id)],
        });
      }
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();
  const token = useToken();

  return useMutation({
    mutationFn: (id) => api.cancelAppointment(token, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: appointmentsQueryKey });
      queryClient.invalidateQueries({ queryKey: myServicePackagesQueryKey });
      queryClient.invalidateQueries({
        queryKey: customerServicePackagesQueryKey,
      });
    },
  });
}

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function formatDateLabel(value) {
  const date = datePartOf(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return String(value ?? "");
  return date.split("-").reverse().join(".");
}

export function formatTimeLabel(value) {
  return format(new Date(value), "HH:mm");
}

export function getErrorMessage(error) {
  if (!(error instanceof ApiError)) return "Beklenmeyen bir hata oluştu";
  if (error.status === 401) return "Oturumunuz sona erdi, lütfen tekrar giriş yapın.";
  if (error.status === 403) return "Bu işlem için yetkiniz yok.";
  if (error.status === 404) return "Kayıt bulunamadı.";
  if (error.status === 0) return error.message;
  return error.message || `İstek başarısız (${error.status})`;
}

export function isConflictError(error) {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 409) return true;
  if (error.status === 422) {
    const errors = error.errors ?? {};
    const startErrors = errors.start_at ?? [];
    const endErrors = errors.end_at ?? [];
    const messages = [
      ...(Array.isArray(startErrors) ? startErrors : [startErrors]),
      ...(Array.isArray(endErrors) ? endErrors : [endErrors]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("tr");
    return (
      messages.includes("slot") ||
      messages.includes("müsait") ||
      messages.includes("çakış")
    );
  }
  return false;
}

export { CONFLICT_MESSAGE };
