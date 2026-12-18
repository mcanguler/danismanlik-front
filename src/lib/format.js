export const TR_MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

export const TR_WEEKDAYS_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const TR_WEEKDAYS_LONG = [
  "Pazar",
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
];

export function parseIsoDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function formatDateTrLong(iso) {
  const date = parseIsoDate(iso);
  if (!date) return String(iso ?? "");
  return `${date.getDate()} ${TR_MONTHS[date.getMonth()]} ${date.getFullYear()} ${TR_WEEKDAYS_LONG[date.getDay()]}`;
}

export function formatPageDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function toAmount(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatAmountNumber(num) {
  // Kuruş kaybolmasın: tam sayıysa kuruşsuz ("500"), değilse 2 hane ("499,90").
  const rounded = Math.round(num * 100) / 100;
  const fractionDigits = Number.isInteger(rounded) ? 0 : 2;
  return rounded.toLocaleString("tr-TR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/** Tutarı TL olarak biçimler: 500 → "500 TL", 499.9 → "499,90 TL". */
export function formatPrice(price) {
  const num = toAmount(price);
  if (num === null) return null;
  return `${formatAmountNumber(num)} TL`;
}

/**
 * Para birimi alanı olan kayıtlar (sipariş/ödeme) için: TRY ise formatPrice ile
 * aynı ("500 TL"); başka bir birimse birimi bir kez ekler ("10 USD").
 * "500 TL TRY" gibi çift birim yazılmasını önler.
 */
export function formatAmount(amount, currency) {
  const num = toAmount(amount);
  if (num === null) return null;
  const code = String(currency ?? "").trim().toUpperCase();
  if (!code || code === "TRY" || code === "TL") return `${formatAmountNumber(num)} TL`;
  return `${formatAmountNumber(num)} ${code}`;
}

export function formatDateTr(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateTimeTr(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeTr(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Sunucudan gelen yerel tarih-saat değerini (ör. "2026-12-22 14:00:00" ya da
 * "2026-12-22T14:00:00") saat dilimi dönüşümü yapmadan "22.12.2026 14:00"
 * biçimine çevirir. Kapalı zaman gibi duvar saati (wall-clock) kayıtları için.
 */
export function formatLocalDateTimeTr(value) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(value));
  if (!match) return String(value);
  const [, year, month, day, hour, minute] = match;
  const date = `${day}.${month}.${year}`;
  return hour ? `${date} ${hour}:${minute}` : date;
}
