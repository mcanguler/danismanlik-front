"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { LoaderCircle, MessageSquareText, ShieldCheck } from "lucide-react";
import { normalizePhoneToE164 } from "@/components/phone-input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError } from "@/lib/api";
import { useSendPhoneChangeCode } from "@/lib/auth-hooks";

/** Profil formunda bu bileşenin yönettiği alanlar (sunucu hataları için). */
export const CONTACT_CHANGE_FIELDS = ["current_password", "phone_code"];

export const CONTACT_CHANGE_DEFAULTS = { current_password: "", phone_code: "" };

function normalizedEmail(value) {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Formdaki telefon / e-posta, kayıtlı değerden farklı mı? */
export function contactChanges(values, user) {
  const phone = values?.phone ? normalizePhoneToE164(values.phone) : "";
  return {
    phone: Boolean(phone) && phone !== (user?.phone ?? ""),
    email: normalizedEmail(values?.email) !== normalizedEmail(user?.email),
  };
}

/**
 * P11-B04: telefon veya e-posta değişirken gönderilecek ek alanlar.
 * Eksikse alanı işaretler ve null döner (istek gönderilmez).
 */
export function contactChangePayload(form, values, user) {
  const changes = contactChanges(values, user);
  if (!changes.phone && !changes.email) return {};

  let valid = true;
  if (!values.current_password) {
    form.setError("current_password", {
      message: "Telefon veya e-postayı değiştirmek için mevcut şifrenizi girin",
    });
    valid = false;
  }
  if (changes.phone && !/^\d{6}$/.test(String(values.phone_code ?? "").trim())) {
    form.setError("phone_code", {
      message: "Yeni numaranıza gönderilen 6 haneli kodu girin",
    });
    valid = false;
  }
  if (!valid) return null;

  return {
    current_password: values.current_password,
    ...(changes.phone ? { phone_code: String(values.phone_code).trim() } : {}),
  };
}

/**
 * P11-B04: Telefon (giriş kimliği) ya da e-posta değişirken mevcut şifreyi,
 * telefon değişirken de yeni numaraya gönderilen SMS kodunu ister. Profil
 * formunun içinde kullanılır; alanlar aynı react-hook-form örneğine bağlıdır.
 */
export function ContactChangeVerification({ form, user, fieldClassName = "" }) {
  const values = useWatch({ control: form.control });
  const changes = contactChanges(values, user);
  const sendCode = useSendPhoneChangeCode();
  const [sentTo, setSentTo] = useState(null);
  const errors = form.formState.errors;

  if (!changes.phone && !changes.email) return null;

  const newPhone = values?.phone ? normalizePhoneToE164(values.phone) : "";
  const codeSent = changes.phone && sentTo === newPhone;

  const handleSendCode = () => {
    form.clearErrors(["current_password", "phone", "phone_code"]);
    if (!values?.current_password) {
      form.setError("current_password", {
        message: "Kod göndermek için mevcut şifrenizi girin",
      });
      return;
    }
    sendCode.mutate(
      { phone: newPhone, current_password: values.current_password },
      {
        onSuccess: () => setSentTo(newPhone),
        onError: (error) => {
          if (error instanceof ApiError && error.errors) {
            for (const [field, messages] of Object.entries(error.errors)) {
              if (field === "current_password" || field === "phone") {
                form.setError(field, {
                  message: Array.isArray(messages) ? messages[0] : messages,
                });
              }
            }
            return;
          }
          form.setError("phone_code", {
            message:
              error instanceof ApiError
                ? error.message
                : "Kod gönderilemedi. Lütfen tekrar deneyin.",
          });
        },
      }
    );
  };

  return (
    <div
      className="flex flex-col gap-4 rounded-xl border border-border-delicate bg-canvas-cream/60 p-4 md:col-span-2"
      data-testid="iletisim-dogrulama"
    >
      <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary-container" />
        {changes.phone
          ? "Telefon numaranız giriş kimliğinizdir. Değiştirmek için mevcut şifrenizi girin ve yeni numaranıza gelen kodu onaylayın."
          : "E-posta adresinizi değiştirmek için mevcut şifrenizi girin."}{" "}
        Kayıttan sonra diğer cihazlardaki oturumlarınız kapatılır.
      </p>

      <div className="flex flex-col gap-2">
        <label
          className="font-label-md text-label-md font-semibold text-on-surface"
          htmlFor="profile_current_password"
        >
          Mevcut şifre *
        </label>
        <PasswordInput
          aria-invalid={Boolean(errors.current_password)}
          autoComplete="current-password"
          className={fieldClassName}
          id="profile_current_password"
          {...form.register("current_password")}
        />
        {errors.current_password && (
          <p className="text-xs text-destructive">
            {errors.current_password.message}
          </p>
        )}
      </div>

      {changes.phone && (
        <div className="flex flex-col gap-2">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="profile_phone_code"
          >
            Yeni numaraya gelen doğrulama kodu *
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              aria-invalid={Boolean(errors.phone_code)}
              autoComplete="one-time-code"
              className={`${fieldClassName} sm:max-w-48`}
              id="profile_phone_code"
              inputMode="numeric"
              maxLength={6}
              placeholder="6 haneli kod"
              {...form.register("phone_code")}
            />
            <button
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary/30 px-4 py-3 font-label-md text-label-md font-semibold text-primary transition-colors hover:bg-primary/5 disabled:pointer-events-none disabled:opacity-60"
              disabled={sendCode.isPending}
              onClick={handleSendCode}
              type="button"
            >
              {sendCode.isPending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <MessageSquareText className="size-4" />
              )}
              {codeSent ? "Kodu yeniden gönder" : "Kod gönder"}
            </button>
          </div>
          {codeSent && !errors.phone_code && (
            <p className="text-xs text-on-surface-variant" role="status">
              Kod {newPhone} numarasına gönderildi; 10 dakika geçerlidir.
            </p>
          )}
          {errors.phone_code && (
            <p className="text-xs text-destructive">{errors.phone_code.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
