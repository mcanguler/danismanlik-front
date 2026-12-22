"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import { api, ApiError } from "@/lib/api";
import { roleHomePath, sanitizeRedirect } from "@/lib/auth";
import { useAuth, useLogin } from "@/lib/auth-hooks";
import { PhoneInput, formatPhoneDisplay } from "@/components/phone-input";
import {
  passwordSchema,
  passwordsMatchRefine,
  phoneSchema,
  PasswordRules,
  PASSWORD_PLACEHOLDER,
} from "@/lib/auth-validation";

const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, "Şifre zorunludur"),
});

const forgotSchema = z.object({ phone: phoneSchema });

const resetSchema = z
  .object({
    code: z.string().regex(/^\d{6}$/, "6 haneli sıfırlama kodunu girin"),
    password: passwordSchema,
    password_confirmation: z.string().min(1, "Şifre tekrarı zorunludur"),
  })
  .refine(...passwordsMatchRefine);

const INPUT_CLASS =
  "w-full h-11 rounded-xl border-0 bg-surface-container-low px-3.5 font-body-md text-body-md text-on-surface placeholder:text-outline outline-none transition-colors focus-visible:bg-surface-container focus-visible:ring-2 focus-visible:ring-ring/50 aria-invalid:ring-3 aria-invalid:ring-destructive/20";

const PHONE_INPUT_PROPS = {
  selectClassName:
    "h-11 w-auto rounded-xl border-0 bg-surface-container-low px-2.5 text-sm font-medium text-on-surface outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
  inputClassName:
    "h-11 rounded-xl border-0 bg-surface-container-low px-3.5 font-body-md text-body-md text-on-surface placeholder:text-outline transition-colors focus-visible:bg-surface-container focus-visible:ring-2 focus-visible:ring-ring/50",
};

function authHref(path, redirect) {
  if (!redirect) return path;
  return `${path}?redirect=${encodeURIComponent(redirect)}`;
}

function PhoneField({ control, name, errors, id }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <PhoneInput
          autoComplete="tel"
          id={id}
          value={field.value}
          onChange={field.onChange}
          aria-invalid={Boolean(errors[name])}
          {...PHONE_INPUT_PROPS}
        />
      )}
    />
  );
}

const RESEND_COOLDOWN_SECONDS = 60;

function rateLimitSeconds(error) {
  if (error instanceof ApiError && error.status === 429) {
    return Math.ceil(error.retryAfter ?? RESEND_COOLDOWN_SECONDS);
  }
  return null;
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="text-xs text-destructive">{message}</p>;
}

export function LoginForm() {
  const login = useLogin();
  const router = useRouter();
  const { user } = useAuth();
  // P06-B04: window.location yerine useSearchParams (istemci gezinmesinde
  // ilk render eski adresi okuyordu ve dönüş adresi kayboluyordu).
  const searchParams = useSearchParams();
  const redirect = sanitizeRedirect(searchParams.get("redirect"));
  // Kayıt ekranındaki "Şifremi unuttum" linki ?view=forgot&phone=... ile gelir
  const [initialParams] = useState(() => new URLSearchParams(searchParams.toString()));
  const [view, setView] = useState(() =>
    initialParams.get("view") === "forgot" ? "forgot" : "login"
  );
  const [forgotStep, setForgotStep] = useState("phone");
  const [forgotPhone, setForgotPhone] = useState("");
  const [forgotNote, setForgotNote] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [loginCooldown, setLoginCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });

  const forgotForm = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { phone: initialParams.get("phone") ?? "" },
  });

  const resetForm = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: "", password: "", password_confirmation: "" },
  });

  const resetPasswordValue = resetForm.watch("password") ?? "";

  const forgot = useMutation({
    mutationFn: (phone) => api.forgotPassword(phone),
  });

  const reset = useMutation({
    mutationFn: (payload) => api.resetPassword(payload),
    onSuccess: () => {
      setForgotStep("done");
      toast.add({
        title: "Şifreniz güncellendi",
        description: "Yeni şifrenizle giriş yapabilirsiniz.",
        type: "success",
      });
    },
    onError: (error) => {
      let hasFieldError = false;
      if (error instanceof ApiError && error.errors) {
        for (const [field, messages] of Object.entries(error.errors)) {
          if (
            field === "code" ||
            field === "password" ||
            field === "password_confirmation"
          ) {
            const message = Array.isArray(messages) ? messages[0] : messages;
            resetForm.setError(field, { message });
            hasFieldError = true;
          }
        }
      }
      // Alan altında mesaj varsa aynısını butonun üstünde tekrar gösterme
      if (hasFieldError) return;
      const wait = rateLimitSeconds(error);
      resetForm.setError("root", {
        message: wait
          ? `Çok fazla deneme yaptınız. ${wait} saniye sonra tekrar deneyin.`
          : error instanceof ApiError
            ? error.message
            : "Şifre sıfırlanamadı. Lütfen tekrar deneyin.",
      });
    },
  });

  useEffect(() => {
    if (!login.isSuccess) return;
    if (user) {
      router.replace(redirect ?? roleHomePath(user.role));
    }
  }, [login.isSuccess, user, router, redirect]);

  useEffect(() => {
    if (!login.isError || !(login.error instanceof ApiError)) return;
    const error = login.error;
    const wait = rateLimitSeconds(error);
    if (wait) {
      setLoginCooldown(wait);
      return;
    }
    // Kimlik hatası ("eşleşmiyor") tek mesaj olarak butonun üstünde gösterilir;
    // alanlar yalnızca kırmızı çerçeve alır (mesaj tekrarlanmaz).
    const fieldMessages = [];
    if (error.errors) {
      for (const [field, messages] of Object.entries(error.errors)) {
        if (field === "phone" || field === "password") {
          const message = Array.isArray(messages) ? messages[0] : messages;
          form.setError(field, { type: "server", message: "" });
          fieldMessages.push(message);
        }
      }
    }
    form.setError("root", { message: fieldMessages[0] ?? error.message });
  }, [login.isError, login.error, form]);

  useEffect(() => {
    if (loginCooldown <= 0) return;
    const timer = setTimeout(
      () => setLoginCooldown((s) => Math.max(0, s - 1)),
      1000
    );
    return () => clearTimeout(timer);
  }, [loginCooldown]);

  const onSubmitLogin = form.handleSubmit((values) => {
    if (loginCooldown > 0) return;
    login.mutate(values);
  });

  const onSubmitForgot = forgotForm.handleSubmit(({ phone }) => {
    setForgotNote(null);
    // Gizlilik: numaranın kayıtlı olup olmadığı sorgulanmaz (hesap numaralandırma).
    // Backend her durumda aynı genel yanıtı döner.
    sendFirstCode(phone);
  });

  const sendFirstCode = (phone) => {
    setForgotPhone(phone);
    forgot.mutate(phone, {
      onSuccess: () => {
        resetForm.reset();
        setCooldown(RESEND_COOLDOWN_SECONDS);
        setForgotStep("reset");
      },
      onError: (error) => {
        const wait = rateLimitSeconds(error);
        if (wait) {
          setCooldown(wait);
          setForgotNote(
            `Çok fazla deneme yapıldı. Lütfen ${wait} saniye sonra tekrar deneyin.`
          );
          return;
        }
        setForgotNote("Kod gönderilemedi. Lütfen bir süre sonra tekrar deneyin.");
      },
    });
  };

  const resendCode = () => {
    if (cooldown > 0 || forgot.isPending) return;
    // Eski "kod geçersiz" vb. hatalar yeni kod gönderilince anlamını yitirir
    resetForm.clearErrors();
    forgot.mutate(forgotPhone, {
      onSuccess: () => {
        resetForm.setValue("code", "");
        setCooldown(RESEND_COOLDOWN_SECONDS);
        toast.add({
          title: "Kod tekrar gönderildi",
          description: `${formatPhoneDisplay(forgotPhone, { mask: true })} numarasına yeni bir sıfırlama kodu gönderildi.`,
          type: "success",
        });
      },
      onError: (error) => {
        const wait = rateLimitSeconds(error);
        if (wait) {
          setCooldown(wait);
          toast.add({
            title: "Çok fazla istek",
            description: `Yeni kod için ${wait} saniye beklemeniz gerekiyor.`,
            type: "error",
          });
          return;
        }
        toast.add({
          title: "Kod gönderilemedi",
          description:
            error instanceof ApiError
              ? error.message
              : "Lütfen bir süre sonra tekrar deneyin.",
          type: "error",
        });
      },
    });
  };

  const onSubmitReset = resetForm.handleSubmit((values) => {
    reset.mutate({ phone: forgotPhone, ...values });
  });

  const backToLogin = () => {
    if (forgotPhone) {
      form.setValue("phone", forgotPhone);
    }
    setView("login");
    setForgotStep("phone");
    setForgotPhone("");
    setForgotNote(null);
    forgotForm.reset();
    resetForm.reset();
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl bg-canvas-pure p-6 shadow-md sm:p-8">
      {view === "login" ? (
        <>
          <h1 className="font-headline-md text-headline-md font-semibold text-primary">
            Giriş Yap
          </h1>
          <p className="mt-1.5 font-body-md text-body-md text-on-surface-variant">
            Hesabınıza telefon numaranız ve şifrenizle giriş yapın.
          </p>
          <form
            className="mt-6 flex flex-col gap-4"
            noValidate
            onSubmit={onSubmitLogin}
          >
            <div className="flex flex-col gap-1.5">
              <label
                className="font-label-md text-label-md font-semibold text-on-surface"
                htmlFor="phone"
              >
                Telefon Numarası
              </label>
              <PhoneField
                control={form.control}
                errors={form.formState.errors}
                id="phone"
                name="phone"
              />
              <FieldError message={form.formState.errors.phone?.message} />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <label
                  className="font-label-md text-label-md font-semibold text-on-surface"
                  htmlFor="password"
                >
                  Şifre
                </label>
                <button
                  className="-my-2 -mr-2 inline-flex min-h-11 items-center px-2 font-label-sm text-label-sm text-burgundy-light hover:text-primary"
                  onClick={() => {
                    const currentPhone = form.getValues("phone");
                    if (currentPhone) {
                      forgotForm.setValue("phone", currentPhone);
                    }
                    setForgotStep("phone");
                    setForgotNote(null);
                    setView("forgot");
                  }}
                  type="button"
                >
                  Şifremi Unuttum
                </button>
              </div>
              <PasswordInput
                toggleClassName="text-outline hover:text-primary"
                autoComplete="current-password"
                className={INPUT_CLASS}
                id="password"
                placeholder={PASSWORD_PLACEHOLDER}
                aria-invalid={Boolean(form.formState.errors.password)}
                {...form.register("password")}
              />
              <FieldError message={form.formState.errors.password?.message} />
            </div>
            {loginCooldown > 0 ? (
              <FieldError
                message={`Çok fazla deneme yaptınız. ${loginCooldown} saniye sonra tekrar deneyin.`}
              />
            ) : (
              <FieldError message={form.formState.errors.root?.message} />
            )}
            <button
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-label-lg text-label-lg font-semibold text-on-primary transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60"
              disabled={login.isPending || loginCooldown > 0}
              type="submit"
            >
              {login.isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {loginCooldown > 0 ? `Giriş Yap (${loginCooldown} sn)` : "Giriş Yap"}
            </button>
          </form>
          <p className="mt-5 text-center font-body-sm text-body-sm text-on-surface-variant">
            Hesabınız yok mu?{" "}
            <Link
              className="font-semibold text-primary hover:text-burgundy-light"
              href={authHref("/register", redirect)}
            >
              Kayıt Ol
            </Link>
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="font-headline-md text-headline-md font-semibold text-primary">
              Şifremi Unuttum
            </h1>
            <p className="mt-1.5 font-body-md text-body-md text-on-surface-variant">
              Telefon numaranıza gönderilen 6 haneli sıfırlama kodu ile şifrenizi sıfırlayabilirsiniz.
            </p>
          </div>
          {forgotStep === "phone" && (
            <form
              className="flex flex-col gap-4"
              noValidate
              onSubmit={onSubmitForgot}
            >
              <div className="flex flex-col gap-1.5">
                <label
                  className="font-label-md text-label-md font-semibold text-on-surface"
                  htmlFor="forgot-phone"
                >
                  Telefon Numarası
                </label>
                <PhoneField
                  control={forgotForm.control}
                  errors={forgotForm.formState.errors}
                  id="forgot-phone"
                  name="phone"
                />
                <FieldError
                  message={forgotForm.formState.errors.phone?.message}
                />
              </div>
              {forgotNote && (
                <div className="flex items-start gap-2 rounded-xl bg-surface-container-low p-3">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-secondary" />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {forgotNote}
                  </span>
                </div>
              )}
              <button
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-label-lg text-label-lg font-semibold text-on-primary transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60"
                disabled={forgot.isPending || cooldown > 0}
                type="submit"
              >
                {forgot.isPending && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                {forgot.isPending
                  ? "Gönderiliyor..."
                  : cooldown > 0
                    ? `Kod Gönder (${cooldown} sn)`
                    : "Kod Gönder"}
              </button>
            </form>
          )}
          {forgotStep === "reset" && (
            <form
              className="flex flex-col gap-4"
              noValidate
              onSubmit={onSubmitReset}
            >
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                <strong className="whitespace-nowrap text-primary">
                  {formatPhoneDisplay(forgotPhone, { mask: true })}
                </strong>{" "}
                numarası sistemde kayıtlıysa 6 haneli sıfırlama kodu SMS ile
                gönderildi. Kod gelmezse numarayı kontrol edin ya da{" "}
                <Link
                  className="font-semibold text-primary underline underline-offset-2 hover:text-burgundy-light"
                  href={authHref("/register", redirect)}
                >
                  yeni hesap oluşturun
                </Link>
                .
              </p>
              <div className="flex flex-col gap-1.5">
                <label
                  className="font-label-md text-label-md font-semibold text-on-surface"
                  htmlFor="reset-code"
                >
                  Sıfırlama Kodu
                </label>
                <Controller
                  control={resetForm.control}
                  name="code"
                  render={({ field }) => (
                    <input
                      autoComplete="one-time-code"
                      className={`${INPUT_CLASS} h-12 text-center text-lg font-semibold tracking-[0.4em]`}
                      id="reset-code"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="••••••"
                      type="text"
                      value={field.value}
                      onChange={(event) =>
                        field.onChange(
                          event.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                    />
                  )}
                />
                <FieldError
                  message={resetForm.formState.errors.code?.message}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  className="font-label-md text-label-md font-semibold text-on-surface"
                  htmlFor="reset-password"
                >
                  Yeni Şifre
                </label>
                <PasswordInput
                  toggleClassName="text-outline hover:text-primary"
                  autoComplete="new-password"
                  className={INPUT_CLASS}
                  id="reset-password"
                  placeholder="Yeni şifrenizi girin"
                  aria-invalid={Boolean(resetForm.formState.errors.password)}
                  {...resetForm.register("password")}
                />
                <PasswordRules value={resetPasswordValue} />
                <FieldError
                  message={resetForm.formState.errors.password?.message}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  className="font-label-md text-label-md font-semibold text-on-surface"
                  htmlFor="reset-password-confirmation"
                >
                  Yeni Şifre (Tekrar)
                </label>
                <PasswordInput
                  toggleClassName="text-outline hover:text-primary"
                  autoComplete="new-password"
                  className={INPUT_CLASS}
                  id="reset-password-confirmation"
                  placeholder="Yeni şifrenizi tekrar girin"
                  aria-invalid={Boolean(
                    resetForm.formState.errors.password_confirmation
                  )}
                  {...resetForm.register("password_confirmation")}
                />
                <FieldError
                  message={
                    resetForm.formState.errors.password_confirmation?.message
                  }
                />
              </div>
              <FieldError message={resetForm.formState.errors.root?.message} />
              <button
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-label-lg text-label-lg font-semibold text-on-primary transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60"
                disabled={reset.isPending}
                type="submit"
              >
                {reset.isPending && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                {reset.isPending ? "Sıfırlanıyor..." : "Şifreyi Sıfırla"}
              </button>
              <button
                className="font-label-sm text-label-sm font-semibold text-burgundy-light hover:text-primary disabled:opacity-60"
                disabled={forgot.isPending || cooldown > 0}
                onClick={resendCode}
                type="button"
                aria-live="polite"
              >
                {forgot.isPending
                  ? "Gönderiliyor..."
                  : cooldown > 0
                    ? `Kodu yeniden gönder (${cooldown} sn)`
                    : "Kodu yeniden gönder"}
              </button>
            </form>
          )}
          {forgotStep === "done" && (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-surface-container-low px-4 py-6 text-center">
              <CircleCheck className="size-6 text-primary" />
              <p className="font-title-sm text-title-sm font-semibold text-primary">
                Şifreniz güncellendi
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Yeni şifrenizle giriş yapabilirsiniz.
              </p>
            </div>
          )}
          <button
            className="inline-flex items-center justify-center gap-1.5 font-label-md text-label-md text-on-surface-variant hover:text-primary"
            onClick={backToLogin}
            type="button"
          >
            <ArrowLeft className="size-4" />
            {forgotStep === "reset" ? "Numarayı değiştir" : "Girişe dön"}
          </button>
        </div>
      )}
    </div>
  );
}
