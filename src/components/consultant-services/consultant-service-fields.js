import { z } from "zod";

export const DURATION_MAX_MINUTES = 480;
export const BREAK_DURATION_MAX_MINUTES = 120;

// Boş alan 0'a çevrilmeden "zorunlu" hatası verir; dolu alan sayıya çevrilir.
function requiredNumber(requiredMessage, invalidMessage) {
  return z
    .union([z.string(), z.number()], { message: requiredMessage })
    .refine((value) => String(value).trim() !== "", {
      message: requiredMessage,
      abort: true,
    })
    .pipe(z.coerce.number({ message: invalidMessage }));
}

// Danışman hizmeti (atama) formlarında ortak fiyat/süre/mola kuralları.
export const consultantServiceNumberFields = {
  price: requiredNumber("Fiyat zorunludur", "Geçerli bir fiyat girin").pipe(
    z.number().min(0, "Fiyat 0 veya daha büyük olmalıdır")
  ),
  duration: requiredNumber("Süre zorunludur", "Geçerli bir süre girin").pipe(
    z
      .number()
      .int({ message: "Süre tam sayı olmalıdır" })
      .min(1, "Süre en az 1 dakika olmalıdır")
      .max(
        DURATION_MAX_MINUTES,
        `Süre en fazla ${DURATION_MAX_MINUTES} dakika olabilir`
      )
  ),
  break_duration: z.coerce
    .number({ message: "Geçerli bir mola süresi girin" })
    .int({ message: "Mola süresi tam sayı olmalıdır" })
    .min(0, "Mola süresi 0 veya daha büyük olmalıdır")
    .max(
      BREAK_DURATION_MAX_MINUTES,
      `Mola süresi en fazla ${BREAK_DURATION_MAX_MINUTES} dakika olabilir`
    ),
};
