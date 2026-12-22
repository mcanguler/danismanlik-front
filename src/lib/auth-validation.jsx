import { z } from "zod";
import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

const phoneRegex = /^\+\d{8,15}$/;

// Yalnızca ülke kodu (ör. "+90") kalmışsa alan boş sayılır.
function isEmptyPhone(value) {
  return !value || /^\+?\d{0,4}$/.test(String(value).trim());
}

export const phoneSchema = z.string().superRefine((value, ctx) => {
  if (isEmptyPhone(value)) {
    ctx.addIssue({ code: "custom", message: "Telefon numarası zorunludur" });
    return;
  }
  if (!phoneRegex.test(value)) {
    ctx.addIssue({ code: "custom", message: "Geçerli bir telefon numarası girin" });
  }
});

/**
 * Canlı ortam backend kuralıyla aynı (AppServiceProvider: Password::min(12)
 * ->mixedCase()->letters()->numbers()->symbols()). Dev ortamı daha gevşek olsa da
 * ön yüz her ortamda aynı kuralı uygular; böylece canlıda sürpriz hata çıkmaz.
 */
export const PASSWORD_RULES = [
  { id: "length", label: "En az 12 karakter", test: (v) => v.length >= 12 },
  { id: "lower", label: "Küçük harf", test: (v) => /\p{Ll}/u.test(v) },
  { id: "upper", label: "Büyük harf", test: (v) => /\p{Lu}/u.test(v) },
  { id: "number", label: "Rakam", test: (v) => /\d/.test(v) },
  { id: "symbol", label: "Sembol (!, ?, * vb.)", test: (v) => /[^\p{L}\d\s]/u.test(v) },
];

export const passwordSchema = z
  .string()
  .min(1, "Şifre zorunludur")
  .refine((v) => PASSWORD_RULES.every((rule) => rule.test(v)), {
    message: "Şifre aşağıdaki kuralların tamamını sağlamalıdır",
  });

export const PASSWORD_PLACEHOLDER = "Şifrenizi girin";

/**
 * Şifre eşleşme kontrolü. Zod 4'te nesne düzeyindeki refine'lar, başka bir
 * alanda hata varsa varsayılan olarak ÇALIŞMAZ. `when` ile yalnızca iki şifre
 * alanının string olması yeterli sayılır; böylece eşleşmeme hatası diğer alan
 * hatalarıyla aynı gönderimde gösterilir.
 *
 * Kullanım: schema.refine(...passwordsMatchRefine)
 */
export const passwordsMatchRefine = [
  (data) =>
    !data.password_confirmation ||
    data.password === data.password_confirmation,
  {
    message: "Şifreler eşleşmiyor",
    path: ["password_confirmation"],
    when: (payload) =>
      typeof payload.value?.password === "string" &&
      typeof payload.value?.password_confirmation === "string",
  },
];

export function PasswordRules({ value = "", className }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-x-3 gap-y-1", className)}>
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value);
        return (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-xs",
              ok ? "text-emerald-700" : "text-on-surface-variant"
            )}
          >
            {ok ? (
              <Check className="size-3.5 shrink-0" aria-hidden />
            ) : (
              <Circle className="size-3 shrink-0" aria-hidden />
            )}
            <span>
              {rule.label}
              <span className="sr-only">{ok ? " (sağlandı)" : " (eksik)"}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
