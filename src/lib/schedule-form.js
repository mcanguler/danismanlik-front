import { useSyncExternalStore } from "react";
import { z } from "zod";
import { isApiError } from "./query-errors";

// Çalışma saati / mola / kapalı zaman formlarında ortak metinler ve yardımcılar.

export const CONSULTANT_REQUIRED_MESSAGE = "Danışman seçimi zorunludur.";
export const DAY_REQUIRED_MESSAGE = "Gün seçimi zorunludur.";
export const TIME_ORDER_MESSAGE =
  "Bitiş saati başlangıç saatinden sonra olmalıdır.";
export const WORKING_HOUR_TIME_ORDER_MESSAGE =
  "Bitiş saati başlangıç saatinden sonra olmalıdır. Gece yarısını aşan çalışma için iki ayrı kayıt ekleyin (ör. 22:00–23:59 ve 00:00–02:00).";
export const PAST_BLOCKED_TIME_MESSAGE =
  "Geçmiş bir tarihe kapalı zaman eklenemez.";

export const BREAK_HELP_TEXT =
  "Mola her hafta aynı gün ve saatte tekrarlanır (ör. öğle arası). Çalışma saatleri içinde olmalıdır.";
export const BLOCKED_TIME_HELP_TEXT =
  "Kapalı zaman yalnızca seçtiğiniz tarih aralığı için geçerlidir (izin, toplantı vb.). Her hafta tekrarlanan aralar için Mola ekleyin.";

/** type="time" alanlarında 5 dakikalık adım (saniye). */
export const TIME_STEP_SECONDS = 300;

/**
 * Gün sözleşmesi (working_hours.day_of_week, breaks.day_of_week ve
 * availability `working_days`): ISO-8601 → 1 = Pazartesi … 7 = Pazar.
 */
export const SCHEDULE_DAYS = [
  { value: 1, label: "Pazartesi", short: "Pzt" },
  { value: 2, label: "Salı", short: "Sal" },
  { value: 3, label: "Çarşamba", short: "Çar" },
  { value: 4, label: "Perşembe", short: "Per" },
  { value: 5, label: "Cuma", short: "Cum" },
  { value: 6, label: "Cumartesi", short: "Cmt" },
  { value: 7, label: "Pazar", short: "Paz" },
];

export const WEEKDAY_VALUES = [1, 2, 3, 4, 5];

export function scheduleDayLabel(day) {
  return (
    SCHEDULE_DAYS.find((item) => item.value === Number(day))?.label ??
    String(day ?? "")
  );
}

/** JS Date → ISO gün numarası (1 = Pazartesi … 7 = Pazar). */
export function isoWeekday(date) {
  return ((date.getDay() + 6) % 7) + 1;
}

export function consultantIdField() {
  return z.coerce
    .number({ message: CONSULTANT_REQUIRED_MESSAGE })
    .int({ message: CONSULTANT_REQUIRED_MESSAGE })
    .min(1, CONSULTANT_REQUIRED_MESSAGE);
}

export function dayOfWeekField() {
  return z.coerce
    .number({ message: DAY_REQUIRED_MESSAGE })
    .int({ message: DAY_REQUIRED_MESSAGE })
    .min(1, DAY_REQUIRED_MESSAGE)
    .max(7, DAY_REQUIRED_MESSAGE);
}

export function daysField() {
  return z
    .array(z.coerce.number().int().min(1).max(7), {
      message: DAY_REQUIRED_MESSAGE,
    })
    .min(1, DAY_REQUIRED_MESSAGE);
}

function pad(value) {
  return String(value).padStart(2, "0");
}

/** Yerel saatle "YYYY-MM-DDTHH:MM" (datetime-local biçimi). */
export function toLocalDateTimeInput(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function localNowDateTime() {
  return toLocalDateTimeInput(new Date());
}

export function localTodayDate() {
  return localNowDateTime().slice(0, 10);
}

function subscribeMinute(callback) {
  const timer = setInterval(callback, 30 * 1000);
  return () => clearInterval(timer);
}

/**
 * Şimdiki yerel zamanı dakika hassasiyetinde ("YYYY-MM-DDTHH:MM") döner.
 * Sunucu render'ında "" döner; böylece `min` öznitelikleri hidrasyon
 * uyuşmazlığı yaratmaz.
 */
export function useLocalNow() {
  return useSyncExternalStore(subscribeMinute, localNowDateTime, () => "");
}

/** Gün + başlangıç saatine göre sıralama (aynıysa danışman adına göre). */
export function compareByDayAndTime(a, b) {
  return (
    Number(a.day_of_week) - Number(b.day_of_week) ||
    String(a.start_time).localeCompare(String(b.start_time)) ||
    String(a.end_time).localeCompare(String(b.end_time)) ||
    String(a.consultantName ?? "").localeCompare(
      String(b.consultantName ?? ""),
      "tr"
    )
  );
}

/** Başlangıç tarih-saatine göre sıralama. */
export function compareByStartAt(a, b) {
  return (
    String(a.start_at).localeCompare(String(b.start_at)) ||
    String(a.end_at).localeCompare(String(b.end_at))
  );
}

/** Danışmana göre istemci tarafı filtre (sunucu filtreyi yok saysa da çalışır). */
export function filterByConsultant(items, consultantId) {
  if (!consultantId) return items;
  return items.filter(
    (item) => String(item.consultant_id) === String(consultantId)
  );
}

/** Bir API hatasından kullanıcıya gösterilecek tek satırlık mesaj. */
export function apiErrorSummary(error) {
  if (!isApiError(error)) return "Beklenmeyen bir hata oluştu";
  for (const messages of Object.values(error.errors ?? {})) {
    const message = Array.isArray(messages) ? messages[0] : messages;
    if (message) return message;
  }
  return error.message || "Beklenmeyen bir hata oluştu";
}

/**
 * Seçilen her gün için sırayla ayrı bir kayıt oluşturur.
 * @returns {Promise<{ created: number[], failed: { day: number, message: string }[] }>}
 */
export async function createForEachDay(days, buildPayload, mutateAsync) {
  const created = [];
  const failed = [];
  for (const day of days) {
    try {
      await mutateAsync(buildPayload(day));
      created.push(day);
    } catch (error) {
      failed.push({ day, message: apiErrorSummary(error) });
    }
  }
  return { created, failed };
}

/** Çoklu gün sonucunu kullanıcıya gösterilecek metne çevirir. */
export function multiDayResultMessage({ created, failed }) {
  const failedText = failed
    .map(({ day, message }) => `${scheduleDayLabel(day)} (${message})`)
    .join(", ");
  if (created.length === 0) {
    return `Hiçbir kayıt eklenmedi. Hata veren günler: ${failedText}`;
  }
  return `${created.length} kayıt eklendi. Hata veren günler: ${failedText}`;
}
