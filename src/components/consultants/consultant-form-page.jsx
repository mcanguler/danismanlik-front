"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { PhoneInput, normalizePhoneToE164 } from "@/components/phone-input";
import { ApiError } from "@/lib/api";
import { slugify } from "@/lib/slugify";
import { toast } from "@/components/ui/toast";
import {
  IMAGE_ALLOWED_MIME_TYPES,
  IMAGE_MAX_SIZE_BYTES,
  IMAGE_MAX_SIZE_MB,
  buildFormData,
  imageFileError,
} from "@/lib/image-upload";
import { ImageUploadField } from "@/components/ui/image-upload-field";
import {
  useCreateConsultant,
  useUpdateConsultant,
} from "@/lib/consultants";
import { ConsultantCertificatesManager } from "@/components/consultants/consultant-certificates-manager";
import { AdminFormPage } from "@/components/admin/admin-form-page";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// E.164: Türkiye (+90) için alan koduyla tam 10 hane, diğer ülkelerde
// ülke kodu dahil 8–15 hane.
function phoneError(value) {
  if (!value) return null;
  if (!/^\+\d+$/.test(value)) return "Geçerli bir telefon numarası girin";
  const digits = value.slice(1);
  if (digits.length <= 3) return "Telefon numarası zorunludur";
  if (digits.startsWith("90")) {
    return digits.length === 12
      ? null
      : "Geçerli bir telefon numarası girin: Türkiye numarası alan koduyla birlikte 10 hanelidir (ör. 532 123 45 67)";
  }
  return digits.length >= 8 && digits.length <= 15
    ? null
    : "Geçerli bir telefon numarası girin: ülke kodu dahil 8–15 hane olmalıdır";
}

const baseFields = {
  first_name: z.string().min(1, "Ad zorunludur"),
  last_name: z.string().min(1, "Soyad zorunludur"),
  phone: z
    .string()
    .min(1, "Telefon numarası zorunludur")
    .superRefine((value, ctx) => {
      const message = phoneError(value);
      if (message) ctx.addIssue({ code: "custom", message });
    }),
  email: z
    .string()
    .min(1, "E-posta zorunludur")
    .trim()
    .email("Geçerli bir e-posta girin"),
  title: z.string().trim().min(1, "Unvan zorunludur"),
  biography: z.string(),
  education: z.string(),
  experience: z.string(),
  profile_image: z
    .any()
    .refine(
      (value) => value == null || IMAGE_ALLOWED_MIME_TYPES.includes(value.type),
      "Sadece JPG, JPEG, PNG ve WEBP formatları desteklenir"
    )
    .refine(
      (value) => value == null || value.size <= IMAGE_MAX_SIZE_BYTES,
      `Dosya boyutu en fazla ${IMAGE_MAX_SIZE_MB} MB olabilir`
    ),
  slug: z.union([
    z.literal(""),
    z.string().regex(slugRegex, "Slug küçük harf, rakam ve tire içerebilir"),
  ]),
  is_active: z.boolean(),
};

const createSchema = z
  .object({
    ...baseFields,
    password: z.string().min(8, "Şifre en az 8 karakter olmalıdır"),
    password_confirmation: z.string().min(1, "Şifre tekrarı zorunludur"),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "Şifreler eşleşmiyor",
    path: ["password_confirmation"],
  });

const updateSchema = z
  .object({
    ...baseFields,
    password: z.union([
      z.literal(""),
      z.string().min(8, "Şifre en az 8 karakter olmalıdır"),
    ]),
    password_confirmation: z.union([z.literal(""), z.string()]),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "Şifreler eşleşmiyor",
    path: ["password_confirmation"],
  });

function toFormValues(consultant) {
  const user = consultant?.user ?? {};
  return {
    first_name: user.first_name ?? consultant?.first_name ?? "",
    last_name: user.last_name ?? consultant?.last_name ?? "",
    phone: normalizePhoneToE164(user.phone ?? consultant?.phone),
    email: user.email ?? consultant?.email ?? "",
    password: "",
    password_confirmation: "",
    title: consultant?.title ?? "",
    biography: consultant?.biography ?? "",
    education: consultant?.education ?? "",
    experience: consultant?.experience ?? "",
    profile_image: null,
    slug: consultant?.slug ?? "",
    is_active: consultant ? Boolean(consultant.is_active) : true,
  };
}

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

export function ConsultantCreatePage() {
  return (
    <AdminFormPage
      backHref="/dashboard/admin/danismanlar"
      backLabel="Danışmanlar"
      title="Yeni Danışman"
      description="Danışman bilgilerini girin"
      cardTitle="Danışman Bilgileri"
    >
      <ConsultantForm isEdit={false} consultant={null} />
    </AdminFormPage>
  );
}

export function ConsultantEditPage({ id, query }) {
  const consultant = query.data;

  if (query.isPending) {
    return (
      <AdminFormPage
        backHref="/dashboard/admin/danismanlar"
        backLabel="Danışmanlar"
        title="Danışmanı Düzenle"
      >
        <div className="flex justify-center py-10">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
        </div>
      </AdminFormPage>
    );
  }

  if (query.isError) {
    return (
      <AdminFormPage
        backHref="/dashboard/admin/danismanlar"
        backLabel="Danışmanlar"
        title="Danışmanı Düzenle"
      >
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="text-sm text-destructive">{getErrorMessage(query.error)}</p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Tekrar Dene
          </Button>
        </div>
      </AdminFormPage>
    );
  }

  return (
    <AdminFormPage
      backHref="/dashboard/admin/danismanlar"
      backLabel="Danışmanlar"
      title="Danışmanı Düzenle"
      description={consultant?.name ?? "Danışman bilgileri"}
      cardTitle="Danışman Bilgileri"
    >
      <ConsultantForm key={consultant.id} isEdit consultant={consultant} />
      <div className="mt-8 rounded-2xl bg-surface-container-lowest p-6 shadow-sm sm:p-8">
        <div className="mb-6 border-b border-surface-container-high pb-4">
          <h2 className="font-title-lg text-title-lg text-primary">
            Sertifika Galerisi
          </h2>
          <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
            Danışmanın sertifika ve belgelerini yükleyin, sıralayın; genel
            danışman sayfasında görüntülenir.
          </p>
        </div>
        <ConsultantCertificatesManager consultant={consultant} />
      </div>
    </AdminFormPage>
  );
}

function ConsultantForm({ isEdit, consultant }) {
  const router = useRouter();
  const create = useCreateConsultant();
  const update = useUpdateConsultant();
  const mutation = isEdit ? update : create;
  const schema = isEdit ? updateSchema : createSchema;
  const fieldNames = Object.keys(schema.shape);

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(consultant),
  });
  const [profileImageRemoved, setProfileImageRemoved] = useState(false);
  // P15-B03: gelecekte randevusu olan danışman pasifleştirilirken backend
  // onay ister; uyarı gösterilir, onaylanırsa istek onay bayrağıyla tekrarlanır.
  const [deactivationWarning, setDeactivationWarning] = useState(null);
  // Oluşturmada slug ad-soyaddan önerilir (yer tutucu olarak). Alan boş
  // bırakılırsa backend aynı öneriyi çakışmasız biçimde üretir.
  const firstName = useWatch({ control: form.control, name: "first_name" }) ?? "";
  const lastName = useWatch({ control: form.control, name: "last_name" }) ?? "";
  const suggestedSlug = isEdit ? "" : slugify(`${firstName} ${lastName}`);
  const biography = useWatch({ control: form.control, name: "biography" }) ?? "";
  const education = useWatch({ control: form.control, name: "education" }) ?? "";
  const experience = useWatch({ control: form.control, name: "experience" }) ?? "";

  const handleError = (error) => {
    if (error instanceof ApiError) {
      for (const [field, messages] of Object.entries(error.errors ?? {})) {
        const formField = field === "image" ? "profile_image" : field;
        if (fieldNames.includes(formField)) {
          const message = Array.isArray(messages) ? messages[0] : messages;
          form.setError(formField, { message });
        }
      }
      form.setError("root", { message: error.message });
    } else {
      form.setError("root", { message: "Beklenmeyen bir hata oluştu" });
    }
  };

  const onSubmit = form.handleSubmit((values) => {
    const { profile_image, password, password_confirmation, ...rest } = values;
    const fields = {
      first_name: rest.first_name,
      last_name: rest.last_name,
      phone: rest.phone,
      email: rest.email,
      title: rest.title,
      biography: rest.biography ?? "",
      education: rest.education ?? "",
      experience: rest.experience ?? "",
      slug: rest.slug ?? "",
      is_active: rest.is_active,
    };
    if (password) {
      fields.password = password;
      fields.password_confirmation = password_confirmation;
    }
    const hasNewImage =
      typeof File !== "undefined" && profile_image instanceof File;

    if (isEdit) {
      const sendUpdate = (confirmDeactivation) => {
        const updateFields = confirmDeactivation
          ? { ...fields, confirm_deactivation: true }
          : fields;
        let payload;
        if (hasNewImage) {
          payload = buildFormData({ _method: "PUT", ...updateFields });
          payload.append("profile_image", profile_image);
        } else if (profileImageRemoved) {
          payload = buildFormData({
            _method: "PUT",
            ...updateFields,
            profile_image_remove: 1,
          });
        } else {
          payload = updateFields;
        }
        update.mutate(
          { id: consultant.id, payload },
          {
            onSuccess: () => {
              setDeactivationWarning(null);
              toast.add({ title: "Danışman güncellendi", type: "success" });
              router.push("/dashboard/admin/danismanlar");
            },
            onError: (error) => {
              const warning =
                error instanceof ApiError
                  ? error.errors?.confirm_deactivation
                  : null;
              if (warning && !confirmDeactivation) {
                setDeactivationWarning({
                  message: Array.isArray(warning) ? warning[0] : warning,
                  confirm: () => sendUpdate(true),
                });
                return;
              }
              setDeactivationWarning(null);
              handleError(error);
            },
          }
        );
      };
      sendUpdate(false);
      return;
    }

    const payload = buildFormData(fields);
    if (hasNewImage) payload.append("profile_image", profile_image);
    create.mutate(payload, {
      onSuccess: () => {
        toast.add({ title: "Danışman oluşturuldu", type: "success" });
        router.push("/dashboard/admin/danismanlar");
      },
      onError: handleError,
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="first_name">Ad</Label>
        <Input
          id="first_name"
          type="text"
          autoComplete="given-name"
          placeholder="Adınız"
          aria-invalid={Boolean(form.formState.errors.first_name)}
          {...form.register("first_name")}
        />
        {form.formState.errors.first_name && (
          <p className="text-xs text-destructive">
            {form.formState.errors.first_name.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="last_name">Soyad</Label>
        <Input
          id="last_name"
          type="text"
          autoComplete="family-name"
          placeholder="Soyadınız"
          aria-invalid={Boolean(form.formState.errors.last_name)}
          {...form.register("last_name")}
        />
        {form.formState.errors.last_name && (
          <p className="text-xs text-destructive">
            {form.formState.errors.last_name.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Telefon</Label>
        <Controller
          control={form.control}
          name="phone"
          render={({ field }) => (
            <PhoneInput
              id="phone"
              name="phone"
              autoComplete="tel"
              value={field.value}
              onChange={field.onChange}
              aria-invalid={Boolean(form.formState.errors.phone)}
            />
          )}
        />
        {form.formState.errors.phone && (
          <p className="text-xs text-destructive">
            {form.formState.errors.phone.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">E-posta</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="ornek@eposta.com"
          aria-invalid={Boolean(form.formState.errors.email)}
          {...form.register("email")}
        />
        {form.formState.errors.email && (
          <p className="text-xs text-destructive">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">
          {isEdit ? "Şifre (opsiyonel)" : "Şifre"}
        </Label>
        <PasswordInput
          as={Input}
          id="password"
          autoComplete="new-password"
          aria-invalid={Boolean(form.formState.errors.password)}
          {...form.register("password")}
        />
        {isEdit && (
          <p className="text-xs text-muted-foreground">
            Boş bırakılırsa şifre değiştirilmez
          </p>
        )}
        {form.formState.errors.password && (
          <p className="text-xs text-destructive">
            {form.formState.errors.password.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password_confirmation">Şifre Tekrarı</Label>
        <PasswordInput
          as={Input}
          id="password_confirmation"
          autoComplete="new-password"
          aria-invalid={Boolean(form.formState.errors.password_confirmation)}
          {...form.register("password_confirmation")}
        />
        {form.formState.errors.password_confirmation && (
          <p className="text-xs text-destructive">
            {form.formState.errors.password_confirmation.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Unvan</Label>
        <Input
          id="title"
          type="text"
          placeholder="Örn. Kurucu Danışman"
          aria-invalid={Boolean(form.formState.errors.title)}
          {...form.register("title")}
        />
        {form.formState.errors.title && (
          <p className="text-xs text-destructive">
            {form.formState.errors.title.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="biography">Biyografi</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {biography.length} karakter
          </span>
        </div>
        <Textarea
          id="biography"
          rows={8}
          className="min-h-[calc(8lh_+_1rem)]"
          placeholder="Danışman hakkında bilgi (danışman detay sayfasında gösterilir)"
          {...form.register("biography")}
        />
        {form.formState.errors.biography && (
          <p className="text-xs text-destructive">
            {form.formState.errors.biography.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="education">Eğitim</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {education.length} karakter
          </span>
        </div>
        <Textarea
          id="education"
          rows={5}
          className="min-h-[calc(5lh_+_1rem)]"
          placeholder="Eğitim bilgileri (her satıra bir madde yazabilirsiniz)"
          {...form.register("education")}
        />
        {form.formState.errors.education && (
          <p className="text-xs text-destructive">
            {form.formState.errors.education.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="experience">Deneyim</Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {experience.length} karakter
          </span>
        </div>
        <Textarea
          id="experience"
          rows={5}
          className="min-h-[calc(5lh_+_1rem)]"
          placeholder="Deneyim bilgileri (her satıra bir madde yazabilirsiniz)"
          {...form.register("experience")}
        />
        {form.formState.errors.experience && (
          <p className="text-xs text-destructive">
            {form.formState.errors.experience.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="profile_image">Profil Görseli</Label>
        <Controller
          control={form.control}
          name="profile_image"
          render={({ field }) => (
            <ImageUploadField
              aspect="4 / 5"
              disabled={mutation.isPending}
              error={form.formState.errors.profile_image?.message}
              existingUrl={isEdit ? (consultant.profile_image ?? "") : ""}
              hint="Önerilen: 800×1000 px (4:5). Detay sayfasında 4:5, danışman kartlarında kare kırpılarak gösterilir; yüzü ortada ve üst kısımda tutun."
              id="profile_image"
              removed={profileImageRemoved}
              onClearSelection={() => field.onChange(null)}
              onRemoveExisting={
                isEdit ? () => setProfileImageRemoved(true) : undefined
              }
              onSelect={(file) => {
                const fileError = imageFileError(file);
                // Geçersiz dosya da alana yazılır: hata hemen gösterilir ve
                // şema kaydı engeller.
                field.onChange(file);
                if (fileError) return fileError;
                form.clearErrors("profile_image");
                setProfileImageRemoved(false);
                return true;
              }}
              onUndoRemoveExisting={
                isEdit ? () => setProfileImageRemoved(false) : undefined
              }
            />
          )}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slug">Slug</Label>
        <Input
          id="slug"
          type="text"
          placeholder={suggestedSlug || "ornek-danisman"}
          aria-invalid={Boolean(form.formState.errors.slug)}
          {...form.register("slug")}
        />
        {isEdit ? (
          <>
            <p className="text-xs text-muted-foreground">
              Ad değiştirildiğinde slug değişmez.
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Slug değişirse eski bağlantılar çalışmaz.
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {suggestedSlug
              ? `Boş bırakılırsa ad ve soyaddan oluşturulur: ${suggestedSlug}`
              : "Boş bırakılırsa ad ve soyaddan otomatik oluşturulur"}
          </p>
        )}
        {form.formState.errors.slug && (
          <p className="text-xs text-destructive">
            {form.formState.errors.slug.message}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="is_active">Aktif</Label>
          <p className="text-xs text-muted-foreground">
            Danışmanın aktif/pasif durumu
          </p>
        </div>
        <Controller
          control={form.control}
          name="is_active"
          render={({ field }) => (
            <Switch
              id="is_active"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>
      {form.formState.errors.root && (
        <p className="text-sm text-destructive">
          {form.formState.errors.root.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={mutation.isPending} className="h-10">
          {mutation.isPending && (
            <LoaderCircle className="size-4 animate-spin" />
          )}
          {mutation.isPending
            ? "Kaydediliyor..."
            : isEdit
              ? "Kaydet"
              : "Oluştur"}
        </Button>
      </div>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) setDeactivationWarning(null);
        }}
        open={Boolean(deactivationWarning)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Danışmanın gelecek randevuları var</AlertDialogTitle>
            <AlertDialogDescription>
              {deactivationWarning?.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-10">Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              className="h-10"
              disabled={update.isPending}
              onClick={() => deactivationWarning?.confirm()}
              variant="destructive"
            >
              {update.isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              Yine de Pasifleştir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
