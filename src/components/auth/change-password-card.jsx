"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { CircleCheck, KeyRound, LoaderCircle } from "lucide-react";
import { PasswordInput } from "@/components/ui/password-input";
import { api, ApiError } from "@/lib/api";
import { useAuthStore } from "@/lib/auth";
import {
  passwordSchema,
  passwordsMatchRefine,
  PasswordRules,
} from "@/lib/auth-validation";

const FIELDS = ["current_password", "password", "password_confirmation"];

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Mevcut şifrenizi girin"),
    password: passwordSchema,
    password_confirmation: z.string().min(1, "Yeni şifreyi tekrar girin"),
  })
  .refine(...passwordsMatchRefine)
  .refine((data) => data.password !== data.current_password, {
    message: "Yeni şifre mevcut şifrenizden farklı olmalı",
    path: ["password"],
    when: (payload) =>
      typeof payload.value?.password === "string" &&
      typeof payload.value?.current_password === "string",
  });

const EMPTY_VALUES = {
  current_password: "",
  password: "",
  password_confirmation: "",
};

/**
 * P05-B07: Oturum içi şifre değiştirme kartı (danışman ve müşteri profili).
 * Backend: PUT /v1/profile/password { current_password, password,
 * password_confirmation }. Başarıda diğer oturumlar kapatılır.
 */
export function ChangePasswordCard({
  className = "",
  fieldClassName = "",
  titleClassName = "",
}) {
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY_VALUES,
  });

  const mutation = useMutation({
    mutationFn: (payload) =>
      api.updatePassword(useAuthStore.getState().token, payload),
  });

  // P11-B11: başarıdan sonra form yeniden kurulur (alanlar görsel olarak da
  // boşalır) ve onay, düğmeyi örten bildirim yerine formun içinde gösterilir.
  const [formKey, setFormKey] = useState(0);
  const [successMessage, setSuccessMessage] = useState("");

  const passwordValue = useWatch({ control: form.control, name: "password" }) ?? "";
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    setSuccessMessage("");
    mutation.mutate(values, {
      onSuccess: (response) => {
        form.reset(EMPTY_VALUES);
        setFormKey((current) => current + 1);
        setSuccessMessage(
          `${response?.message || "Şifreniz güncellendi."} Diğer cihazlardaki oturumlarınız kapatıldı.`
        );
      },
      onError: (error) => {
        if (error instanceof ApiError && error.errors) {
          for (const [field, messages] of Object.entries(error.errors)) {
            if (FIELDS.includes(field)) {
              form.setError(field, {
                message: Array.isArray(messages) ? messages[0] : messages,
              });
            }
          }
        }
        form.setError("root", {
          message:
            error instanceof ApiError
              ? error.message
              : "Şifre güncellenemedi. Lütfen tekrar deneyin.",
        });
      },
    });
  });

  return (
    <section
      aria-labelledby="change-password-title"
      className={className}
      data-testid="sifre-degistir"
    >
      <div className="mb-6 flex items-center gap-3 border-b border-surface-container-high pb-6">
        <KeyRound aria-hidden="true" className="size-5 text-accent-gold" />
        <h2 className={titleClassName} id="change-password-title">
          Şifre Değiştir
        </h2>
      </div>
      <form
        className="grid grid-cols-1 gap-5 md:grid-cols-2"
        key={formKey}
        noValidate
        onChange={() => successMessage && setSuccessMessage("")}
        onSubmit={onSubmit}
      >
        <div className="flex flex-col gap-2 md:col-span-2">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="current_password"
          >
            Mevcut şifre
          </label>
          <PasswordInput
            aria-invalid={Boolean(errors.current_password)}
            autoComplete="current-password"
            className={fieldClassName}
            id="current_password"
            {...form.register("current_password")}
          />
          {errors.current_password && (
            <p className="text-xs text-destructive">
              {errors.current_password.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="new_password"
          >
            Yeni şifre
          </label>
          <PasswordInput
            aria-describedby="new_password-help"
            aria-invalid={Boolean(errors.password)}
            autoComplete="new-password"
            className={fieldClassName}
            id="new_password"
            {...form.register("password")}
          />
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="new_password_confirmation"
          >
            Yeni şifre (tekrar)
          </label>
          <PasswordInput
            aria-invalid={Boolean(errors.password_confirmation)}
            autoComplete="new-password"
            className={fieldClassName}
            id="new_password_confirmation"
            {...form.register("password_confirmation")}
          />
          {errors.password_confirmation && (
            <p className="text-xs text-destructive">
              {errors.password_confirmation.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 md:col-span-2" id="new_password-help">
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            En az 12 karakter; büyük harf, küçük harf, rakam ve sembol içermeli.
          </p>
          <PasswordRules value={passwordValue} />
        </div>
        {errors.root && (
          <p className="text-sm text-destructive md:col-span-2" role="alert">
            {errors.root.message}
          </p>
        )}
        {successMessage && (
          <p
            className="flex items-start gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 md:col-span-2 dark:text-emerald-400"
            role="status"
          >
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {successMessage}
          </p>
        )}
        <div className="flex justify-end md:col-span-2">
          <button
            className="flex items-center gap-2 rounded-xl bg-primary px-8 py-3.5 font-label-lg text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-burgundy-light hover:shadow-lg disabled:pointer-events-none disabled:opacity-60"
            disabled={mutation.isPending}
            type="submit"
          >
            {mutation.isPending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <KeyRound className="size-4" />
            )}
            <span>Şifreyi Güncelle</span>
          </button>
        </div>
      </form>
    </section>
  );
}
