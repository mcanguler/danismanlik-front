"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { PhoneInput } from "@/components/phone-input";
import { KvkkModalLink } from "@/components/kvkk-modal";
import { ApiError } from "@/lib/api";
import { roleHomePath, sanitizeRedirect } from "@/lib/auth";
import {
  passwordSchema,
  passwordsMatchRefine,
  phoneSchema,
  PasswordRules,
} from "@/lib/auth-validation";
import { useAuth, useRegister } from "@/lib/auth-hooks";

const NAME_MAX = 50;
// Harf (Türkçe dahil), boşluk, tire, kesme işareti ve nokta
const NAME_REGEX = /^[\p{L}][\p{L}\s'’.-]*$/u;

function nameField(label) {
  return z
    .string()
    .trim()
    .min(1, `${label} zorunludur`)
    .max(NAME_MAX, `${label} en fazla ${NAME_MAX} karakter olabilir`)
    .regex(NAME_REGEX, `${label} yalnızca harf, boşluk ve tire içerebilir`);
}

const registerSchema = z
  .object({
    first_name: nameField("Ad"),
    last_name: nameField("Soyad"),
    phone: phoneSchema,
    email: z.union([
      z.literal(""),
      z.string().trim().email("Geçerli bir e-posta girin"),
    ]),
    password: passwordSchema,
    password_confirmation: z.string().min(1, "Şifre tekrarı zorunludur"),
    consent: z.literal(true, {
      message: "Devam etmek için KVKK metnini onaylamanız gerekir",
    }),
  })
  .refine(...passwordsMatchRefine);

const FIELD_ORDER = [
  "first_name",
  "last_name",
  "phone",
  "email",
  "password",
  "password_confirmation",
  "consent",
];

function scrollToFirstError(errors) {
  const first = FIELD_ORDER.find((name) => errors[name]);
  if (!first) return;
  const el = document.getElementById(first === "consent" ? "consent" : first);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
  el?.focus({ preventScroll: true });
}

function isPhoneTakenError(field, message) {
  return field === "phone" && /alınmış|zaten|taken|kullanılıyor|mevcut/i.test(message);
}

const INPUT_CLASS =
  "w-full h-11 rounded-xl border-0 bg-canvas-cream px-3.5 font-body-md text-body-md text-on-surface placeholder:text-outline outline-none transition-colors focus-visible:bg-canvas-pure focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:ring-3 aria-invalid:ring-destructive/20";

function authHref(path, redirect) {
  if (!redirect) return path;
  return `${path}?redirect=${encodeURIComponent(redirect)}`;
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

export function RegisterForm() {
  const register = useRegister();
  const router = useRouter();
  const { user } = useAuth();
  // P06-B04: dönüş adresi useSearchParams ile okunur.
  const searchParams = useSearchParams();
  const redirect = sanitizeRedirect(searchParams.get("redirect"));

  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      phone: "",
      email: "",
      password: "",
      password_confirmation: "",
      consent: false,
    },
  });

  useEffect(() => {
    if (!register.isSuccess) return;
    if (user) {
      router.replace(redirect ?? roleHomePath(user.role));
    } else {
      router.replace(redirect ?? "/login");
    }
  }, [register.isSuccess, user, router, redirect]);

  const [phoneTaken, setPhoneTaken] = useState(false);
  const passwordValue = form.watch("password") ?? "";

  useEffect(() => {
    if (!register.isError || !(register.error instanceof ApiError)) return;
    const error = register.error;
    const fieldErrors = {};
    if (error.errors) {
      for (const [field, messages] of Object.entries(error.errors)) {
        if (
          ["first_name", "last_name", "phone", "email", "password"].includes(
            field
          )
        ) {
          const raw = Array.isArray(messages) ? messages[0] : messages;
          const taken = isPhoneTakenError(field, raw);
          if (taken) setPhoneTaken(true);
          const message = taken
            ? "Bu telefon numarasıyla zaten bir hesap var."
            : raw;
          form.setError(field, { type: "server", message });
          fieldErrors[field] = true;
        }
      }
    }
    // Alan altında gösterilen hatayı butonun üstünde tekrarlama
    if (Object.keys(fieldErrors).length > 0) {
      scrollToFirstError(fieldErrors);
    } else {
      form.setError("root", { message: error.message });
    }
  }, [register.isError, register.error, form]);

  const onSubmit = form.handleSubmit(
    ({ email, ...values }) => {
      setPhoneTaken(false);
      register.mutate(email ? { ...values, email } : values);
    },
    (errors) => scrollToFirstError(errors)
  );

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-canvas-pure p-6 shadow-md sm:p-8">
      <h1 className="font-headline-md text-headline-md font-semibold text-primary">
        Kayıt Ol
      </h1>
      <p className="mt-1.5 font-body-md text-body-md text-on-surface-variant">
        Hesabınızı oluşturun; sepetiniz giriş sonrası sizinle kalır.
      </p>
      <form className="mt-6 flex flex-col gap-4" noValidate onSubmit={onSubmit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              className="font-label-md text-label-md font-semibold text-on-surface"
              htmlFor="first_name"
            >
              Ad
            </label>
            <input
              autoComplete="given-name"
              className={INPUT_CLASS}
              id="first_name"
              maxLength={NAME_MAX}
              placeholder="Adınız"
              aria-invalid={Boolean(form.formState.errors.first_name)}
              {...form.register("first_name")}
            />
            <FieldError message={form.formState.errors.first_name?.message} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              className="font-label-md text-label-md font-semibold text-on-surface"
              htmlFor="last_name"
            >
              Soyad
            </label>
            <input
              autoComplete="family-name"
              className={INPUT_CLASS}
              id="last_name"
              maxLength={NAME_MAX}
              placeholder="Soyadınız"
              aria-invalid={Boolean(form.formState.errors.last_name)}
              {...form.register("last_name")}
            />
            <FieldError message={form.formState.errors.last_name?.message} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="phone"
          >
            Telefon Numarası
          </label>
          <Controller
            control={form.control}
            name="phone"
            render={({ field }) => (
              <PhoneInput
                autoComplete="tel"
                id="phone"
                value={field.value}
                onChange={field.onChange}
                aria-invalid={Boolean(form.formState.errors.phone)}
                selectClassName="h-11 w-auto rounded-xl border-0 bg-canvas-cream px-2.5 text-sm font-medium text-on-surface outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40"
                inputClassName="h-11 rounded-xl border-0 bg-canvas-cream px-3.5 font-body-md text-body-md text-on-surface outline-none transition-colors focus-visible:bg-canvas-pure focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:ring-3 aria-invalid:ring-destructive/20"
              />
            )}
          />
          <FieldError message={form.formState.errors.phone?.message} />
          {phoneTaken && form.formState.errors.phone && (
            <p className="text-xs text-on-surface-variant">
              <Link
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:text-burgundy-light"
                href={authHref("/login", redirect)}
              >
                Giriş yap
              </Link>
              <span className="mx-2" aria-hidden>
                ·
              </span>
              <Link
                className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:text-burgundy-light"
                href={`${authHref("/login", redirect)}${redirect ? "&" : "?"}view=forgot&phone=${encodeURIComponent(form.getValues("phone") ?? "")}`}
              >
                Şifremi unuttum
              </Link>
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="email"
          >
            E-posta{" "}
            <span className="font-normal text-on-surface-variant">
              (opsiyonel)
            </span>
          </label>
          <input
            autoComplete="email"
            className={INPUT_CLASS}
            id="email"
            placeholder="ornek@alanadi.com"
            type="email"
            aria-invalid={Boolean(form.formState.errors.email)}
            {...form.register("email")}
          />
          <FieldError message={form.formState.errors.email?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="password"
          >
            Şifre
          </label>
          <PasswordInput
            toggleClassName="text-outline hover:text-primary"
            autoComplete="new-password"
            className={INPUT_CLASS}
            id="password"
            placeholder="Şifrenizi oluşturun"
            aria-invalid={Boolean(form.formState.errors.password)}
            aria-describedby="password-rules"
            {...form.register("password")}
          />
          <PasswordRules value={passwordValue} />
          <span id="password-rules" className="sr-only">
            En az 12 karakter; büyük harf, küçük harf, rakam ve sembol içermeli.
          </span>
          <FieldError message={form.formState.errors.password?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label-md text-label-md font-semibold text-on-surface"
            htmlFor="password_confirmation"
          >
            Şifre Tekrarı
          </label>
          <PasswordInput
            toggleClassName="text-outline hover:text-primary"
            autoComplete="new-password"
            className={INPUT_CLASS}
            id="password_confirmation"
            placeholder="Şifrenizi tekrar girin"
            aria-invalid={Boolean(form.formState.errors.password_confirmation)}
            {...form.register("password_confirmation")}
          />
          <FieldError
            message={form.formState.errors.password_confirmation?.message}
          />
        </div>
        <div className="flex items-center gap-1">
          {/* 48x48 (mobil) / 44x44 (masaüstü) dokunma alanı; kutu mobilde 24px, masaüstünde 20px */}
          <label
            className="-ml-3 flex size-12 shrink-0 cursor-pointer items-center justify-center sm:size-11"
            htmlFor="consent"
          >
            <input
              className="size-6 cursor-pointer rounded accent-primary sm:size-5"
              id="consent"
              type="checkbox"
              aria-invalid={Boolean(form.formState.errors.consent)}
              {...form.register("consent")}
            />
            <span className="sr-only">KVKK Aydınlatma Metni onayı</span>
          </label>
          <span className="font-body-sm text-body-sm text-on-surface">
          <KvkkModalLink className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2 hover:text-burgundy-light" />
            <label className="cursor-pointer" htmlFor="consent">
              &apos;ni okudum ve onaylıyorum.
            </label>
          </span>
        </div>
        <FieldError message={form.formState.errors.consent?.message} />
        <FieldError message={form.formState.errors.root?.message} />
        <button
          className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-label-lg text-label-lg font-semibold text-on-primary transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60"
          disabled={register.isPending}
          type="submit"
        >
          {register.isPending && (
            <LoaderCircle className="size-4 animate-spin" />
          )}
          Kayıt Ol
        </button>
      </form>
      <p className="mt-5 text-center font-body-sm text-body-sm text-on-surface-variant">
        Zaten hesabınız var mı?{" "}
        <Link
          className="font-semibold text-primary hover:text-burgundy-light"
          href={authHref("/login", redirect)}
        >
          Giriş Yap
        </Link>
      </p>
    </div>
  );
}
