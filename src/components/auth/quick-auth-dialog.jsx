"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CircleAlert,
  LoaderCircle,
  Lock,
  Mail,
  User,
  UserPlus,
} from "lucide-react";
import { KvkkModalLink } from "@/components/kvkk-modal";
import { PhoneInput, normalizePhoneToE164 } from "@/components/phone-input";
import { PasswordInput } from "@/components/ui/password-input";
import { SiteModal } from "@/components/ui/site-modal";
import { toast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import { useLogin, useRegister } from "@/lib/auth-hooks";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "w-full px-4 py-3 rounded-xl border border-border-delicate bg-canvas-cream text-on-surface placeholder:text-outline font-body-md text-body-md outline-none transition-all focus:border-primary-container/40 focus:bg-canvas-pure";
const LABEL_CLASS =
  "block font-label-md text-label-md text-primary font-semibold";
const PRIMARY_BUTTON_CLASS =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-container px-5 py-3.5 font-label-lg text-label-lg font-semibold text-on-primary shadow-md transition-colors hover:bg-burgundy-light disabled:opacity-60 disabled:pointer-events-none";

const EMPTY_FORM = {
  phone: "",
  password: "",
  name: "",
  email: "",
  newPassword: "",
  newPasswordConfirmation: "",
  consent: false,
};

function errorMessage(error) {
  return error?.message ?? "Bir sorun oluştu, lütfen tekrar deneyin.";
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="font-body-sm text-body-sm text-error">{message}</p>;
}

/**
 * Satın alma akışında sayfadan ayrılmadan üye girişi / kayıt.
 *
 * Randevu sihirbazındaki gibi önce telefon numarası alınır: numara kayıtlıysa
 * şifreyle giriş, değilse aynı pencerede kayıt formu açılır. Oturum açılınca
 * `onAuthenticated(user)` çağrılır ve satın alma kaldığı yerden sürer.
 */
export function QuickAuthDialog({
  open,
  onOpenChange,
  onAuthenticated,
  title = "Devam etmek için giriş yapın",
  description = "Telefon numaranızla giriş yapın ya da birkaç bilgiyle hemen üye olun; satın alma kaldığınız yerden devam eder.",
  purpose = "satın almanıza",
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [phoneCheck, setPhoneCheck] = useState({ status: "idle" });
  const checkIdRef = useRef(0);
  const login = useLogin();
  const register = useRegister();

  const phoneE164 = normalizePhoneToE164(form.phone);
  const phoneValid = /^\+\d{10,15}$/.test(phoneE164);

  // Pencere kapanınca form temizlenir; bir sonraki açılış boş başlar.
  const handleOpenChange = (next) => {
    if (!next) {
      setForm(EMPTY_FORM);
      setErrors({});
      setPhoneCheck({ status: "idle" });
    }
    onOpenChange?.(next);
  };

  // Numara yazıldıkça kayıtlı mı diye bakılır (randevu sihirbazıyla aynı).
  useEffect(() => {
    if (!open || !phoneValid) return undefined;
    const checkId = (checkIdRef.current += 1);
    const timer = setTimeout(async () => {
      setPhoneCheck({ status: "checking" });
      try {
        const data = await api.phoneExists(phoneE164);
        if (checkId !== checkIdRef.current) return;
        setPhoneCheck({ status: data?.exists ? "exists" : "free" });
      } catch {
        if (checkId !== checkIdRef.current) return;
        setPhoneCheck({ status: "error" });
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [open, phoneE164, phoneValid]);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const finish = (user, message) => {
    toast.add({ title: message, type: "success" });
    handleOpenChange(false);
    onAuthenticated?.(user);
  };

  const handleLogin = () => {
    if (!form.password) {
      setErrors({ password: "Şifrenizi girin" });
      return;
    }
    login.mutate(
      { phone: phoneE164, password: form.password },
      {
        onSuccess: ({ user }) => finish(user, "Giriş yapıldı"),
        onError: (error) => setErrors({ password: errorMessage(error) }),
      },
    );
  };

  const handleRegister = () => {
    const next = {};
    const nameParts = form.name.trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) next.name = "Adınızı ve soyadınızı girin";
    const email = form.email.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      next.email = "Geçerli bir e-posta adresi girin";
    }
    if (form.newPassword.length < 8) {
      next.newPassword = "Şifre en az 8 karakter olmalıdır";
    }
    if (form.newPasswordConfirmation !== form.newPassword) {
      next.newPasswordConfirmation = "Şifreler eşleşmiyor";
    }
    if (!form.consent) {
      next.consent = "Devam etmek için KVKK metnini onaylamanız gerekir";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const [firstName, ...rest] = nameParts;
    register.mutate(
      {
        first_name: firstName,
        last_name: rest.join(" "),
        phone: phoneE164,
        ...(email ? { email } : {}),
        password: form.newPassword,
        password_confirmation: form.newPasswordConfirmation,
      },
      {
        onSuccess: ({ user }) => {
          if (!user) {
            toast.add({
              title: "Hesabınız oluşturuldu",
              description: "Devam etmek için giriş yapın.",
              type: "info",
            });
            setPhoneCheck({ status: "exists" });
            return;
          }
          finish(user, "Hesabınız oluşturuldu");
        },
        onError: (error) => {
          const fieldErrors = {};
          if (error instanceof ApiError && error.errors) {
            for (const [field, messages] of Object.entries(error.errors)) {
              const message = Array.isArray(messages) ? messages[0] : messages;
              if (field === "phone") fieldErrors.phone = message;
              else if (field === "email") fieldErrors.email = message;
              else if (field === "first_name" || field === "last_name") {
                fieldErrors.name = fieldErrors.name ?? message;
              } else if (field === "password")
                fieldErrors.newPassword = message;
              else if (field === "password_confirmation") {
                fieldErrors.newPasswordConfirmation = message;
              }
            }
          }
          setErrors(fieldErrors);
          if (Object.keys(fieldErrors).length === 0) {
            toast.add({
              title: "Kayıt tamamlanamadı",
              description: errorMessage(error),
              type: "error",
            });
          }
        },
      },
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!phoneValid) {
      setErrors({ phone: "Geçerli bir telefon numarası girin" });
      return;
    }
    if (phoneCheck.status === "exists") handleLogin();
    else if (phoneCheck.status === "free") handleRegister();
  };

  const pending = login.isPending || register.isPending;
  const mode = phoneValid ? phoneCheck.status : "idle";
  // Yeni üye kaydında form uzuyor: masaüstünde pencere genişler ve alanlar
  // iki sütuna dizilir; mobilde alttan açılan tek sütun düzeni korunur.
  const wide = mode === "free";

  return (
    <SiteModal
      description={description}
      icon={mode === "free" ? UserPlus : Lock}
      onOpenChange={handleOpenChange}
      open={open}
      size={wide ? "xl" : "sm"}
      title={title}
    >
      <form
        className={cn("grid gap-4", wide && "sm:grid-cols-2 sm:gap-x-5")}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="space-y-2">
          <label className={LABEL_CLASS} htmlFor="quick-auth-phone">
            Telefon Numaranız
          </label>
          <PhoneInput
            autoComplete="tel"
            id="quick-auth-phone"
            inputClassName="h-auto rounded-xl border-0 bg-canvas-cream px-4 py-3 text-on-surface font-body-md text-body-md md:text-body-md placeholder:text-outline transition-all focus-visible:bg-canvas-pure focus-visible:ring-2 focus-visible:ring-ring/40"
            onChange={(value) => {
              setPhoneCheck({ status: "idle" });
              update("phone", value);
            }}
            selectClassName="w-auto rounded-xl border-0 bg-canvas-cream px-3 text-on-surface font-body-md text-body-md transition-all focus-visible:ring-2 focus-visible:ring-ring/50"
            value={form.phone}
          />
          <FieldError message={errors.phone} />
          {mode === "free" && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Bu numara kayıtlı değil. Birkaç bilgiyle hemen üye olun;
              siparişlerinizi hesabınızdan takip edebilirsiniz.
            </p>
          )}
          {mode === "checking" && (
            <p className="flex items-center gap-2 font-body-sm text-body-sm text-secondary">
              <LoaderCircle className="size-4 animate-spin" />
              Numara kontrol ediliyor...
            </p>
          )}
          {mode === "error" && (
            <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>
                Numara kontrol edilemedi.{" "}
                <Link className="underline" href="/login">
                  Giriş sayfasından
                </Link>{" "}
                devam edebilirsiniz.
              </span>
            </p>
          )}
        </div>

        {mode === "exists" && (
          <div className="space-y-2">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Bu numara kayıtlı. Şifrenizle giriş yapın, {purpose} kaldığınız
              yerden devam edin.
            </p>
            <label className={LABEL_CLASS} htmlFor="quick-auth-password">
              Şifreniz
            </label>
            <PasswordInput
              autoComplete="current-password"
              className={INPUT_CLASS}
              id="quick-auth-password"
              onChange={(event) => update("password", event.target.value)}
              placeholder="Şifrenizi girin"
              toggleClassName="text-outline hover:text-primary"
              value={form.password}
            />
            <FieldError message={errors.password} />
            <Link
              className="inline-block py-2 font-label-sm text-label-sm text-primary-container underline underline-offset-4 hover:text-primary"
              href="/login"
            >
              Şifremi unuttum
            </Link>
          </div>
        )}

        {mode === "free" && (
          <>
            <div className="space-y-2">
              <label className={LABEL_CLASS} htmlFor="quick-auth-name">
                Adınız Soyadınız
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3.5 size-5 text-outline" />
                <input
                  autoComplete="name"
                  className={`${INPUT_CLASS} pl-11`}
                  id="quick-auth-name"
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Örn: Ayşe Yılmaz"
                  type="text"
                  value={form.name}
                />
              </div>
              <FieldError message={errors.name} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={LABEL_CLASS} htmlFor="quick-auth-email">
                E-Posta Adresiniz (isteğe bağlı)
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 size-5 text-outline" />
                <input
                  autoComplete="email"
                  className={`${INPUT_CLASS} pl-11`}
                  id="quick-auth-email"
                  onChange={(event) => update("email", event.target.value)}
                  placeholder="ornek@alanadi.com"
                  type="email"
                  value={form.email}
                />
              </div>
              <FieldError message={errors.email} />
            </div>
            <div className="space-y-2">
              <label className={LABEL_CLASS} htmlFor="quick-auth-new-password">
                Şifre Belirleyin
              </label>
              <PasswordInput
                autoComplete="new-password"
                className={INPUT_CLASS}
                id="quick-auth-new-password"
                onChange={(event) => update("newPassword", event.target.value)}
                placeholder="En az 8 karakter"
                toggleClassName="text-outline hover:text-primary"
                value={form.newPassword}
              />
              <FieldError message={errors.newPassword} />
            </div>
            <div className="space-y-2">
              <label
                className={LABEL_CLASS}
                htmlFor="quick-auth-new-password-confirmation"
              >
                Şifre Tekrarı
              </label>
              <PasswordInput
                autoComplete="new-password"
                className={INPUT_CLASS}
                id="quick-auth-new-password-confirmation"
                onChange={(event) =>
                  update("newPasswordConfirmation", event.target.value)
                }
                placeholder="Şifrenizi tekrar girin"
                toggleClassName="text-outline hover:text-primary"
                value={form.newPasswordConfirmation}
              />
              <FieldError message={errors.newPasswordConfirmation} />
            </div>
            <div className="flex flex-col gap-4 pt-1 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                  <input
                    checked={form.consent}
                    className="mt-0.5 size-5 shrink-0 cursor-pointer accent-burgundy-light"
                    onChange={(event) =>
                      update("consent", event.target.checked)
                    }
                    type="checkbox"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    <KvkkModalLink className="underline hover:text-primary-container" />
                    &apos;ni okudum ve onaylıyorum.
                  </span>
                </label>
                <FieldError message={errors.consent} />
              </div>
              <SubmitButton mode={mode} pending={pending} wide />
            </div>
          </>
        )}

        {mode === "exists" && <SubmitButton mode={mode} pending={pending} />}
      </form>
    </SiteModal>
  );
}

function SubmitButton({ mode, pending, wide = false }) {
  return (
    <button
      className={cn(
        PRIMARY_BUTTON_CLASS,
        wide && "sm:w-auto sm:shrink-0 sm:whitespace-nowrap sm:px-8",
      )}
      disabled={pending}
      type="submit"
    >
      {pending ? (
        <LoaderCircle className="size-5 animate-spin" />
      ) : mode === "exists" ? (
        <Lock className="size-5" />
      ) : (
        <UserPlus className="size-5" />
      )}
      <span>
        {pending
          ? mode === "exists"
            ? "Giriş yapılıyor..."
            : "Kayıt oluşturuluyor..."
          : mode === "exists"
            ? "Giriş Yap ve Devam Et"
            : "Kayıt Ol ve Devam Et"}
      </span>
    </button>
  );
}
