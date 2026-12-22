"use client";

import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Building2,
  CircleAlert,
  LoaderCircle,
  MapPin,
  ReceiptText,
  Truck,
} from "lucide-react";
import {
  SiteModal,
  siteModalPrimaryButton,
  siteModalSecondaryButton,
} from "@/components/ui/site-modal";
import { PhoneInput } from "@/components/phone-input";
import { cleanAddressPhone } from "@/lib/addresses";
import { TR_PROVINCES, isTurkey } from "@/lib/tr-locations";
import { ADDRESS_TYPES } from "@/lib/customers";
import { cn } from "@/lib/utils";

const schema = z
  .object({
    address_type: z.enum([ADDRESS_TYPES.SHIPPING, ADDRESS_TYPES.BILLING, ADDRESS_TYPES.BOTH]),
    title: z.string().max(255),
    first_name: z.string().trim().min(1, "Ad zorunludur").max(255),
    last_name: z.string().trim().min(1, "Soyad zorunludur").max(255),
    phone: z.string().max(20),
    country: z.string().max(255),
    city: z.string().trim().min(1, "İl zorunludur").max(255),
    district: z.string().trim().min(1, "İlçe zorunludur").max(255),
    address: z.string().trim().min(5, "Açık adresi girin").max(1000),
    postal_code: z.string().max(20),
    corporate: z.boolean(),
    company_name: z.string().max(255),
    tax_office: z.string().max(255),
    tax_number: z.string().max(50),
  })
  .superRefine((values, ctx) => {
    const billing = values.address_type !== ADDRESS_TYPES.SHIPPING;
    if (!billing || !values.corporate) return;
    if (!values.company_name.trim()) {
      ctx.addIssue({ code: "custom", path: ["company_name"], message: "Şirket adı zorunludur" });
    }
    if (!values.tax_office.trim()) {
      ctx.addIssue({ code: "custom", path: ["tax_office"], message: "Vergi dairesi zorunludur" });
    }
    if (!/^\d{10,11}$/.test(values.tax_number.trim())) {
      ctx.addIssue({
        code: "custom",
        path: ["tax_number"],
        message: "Vergi / TC kimlik no 10-11 haneli olmalıdır",
      });
    }
  });

function toFormValues(address, defaultType) {
  return {
    address_type: address?.address_type ?? defaultType ?? ADDRESS_TYPES.BOTH,
    title: address?.title ?? "",
    first_name: address?.first_name ?? "",
    last_name: address?.last_name ?? "",
    phone: address?.phone ?? "",
    country: address?.country || "Türkiye",
    city: address?.city ?? "",
    district: address?.district ?? "",
    address: address?.address ?? "",
    postal_code: address?.postal_code ?? "",
    corporate: Boolean(address?.company_name || address?.tax_number),
    company_name: address?.company_name ?? "",
    tax_office: address?.tax_office ?? "",
    tax_number: address?.tax_number ?? "",
  };
}

const TYPE_OPTIONS = [
  { value: ADDRESS_TYPES.BOTH, label: "Teslimat + Fatura", hint: "Tek adres, ikisi için", icon: Building2 },
  { value: ADDRESS_TYPES.SHIPPING, label: "Teslimat", hint: "Ürün gönderimi", icon: Truck },
  { value: ADDRESS_TYPES.BILLING, label: "Fatura", hint: "Fatura bilgisi", icon: ReceiptText },
];

const TITLE_CHIPS = ["Ev", "İş", "Diğer"];

const inputClass =
  "h-12 w-full rounded-xl border border-transparent bg-canvas-cream px-4 font-body-md text-body-md text-on-surface outline-none transition-all placeholder:text-outline focus-visible:border-primary-container/30 focus-visible:bg-canvas-pure focus-visible:ring-2 focus-visible:ring-ring/20 aria-invalid:border-destructive/40 aria-invalid:ring-2 aria-invalid:ring-destructive/15";

function Field({ label, htmlFor, error, optional, className, children }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="font-label-md text-label-md font-semibold text-on-surface" htmlFor={htmlFor}>
        {label}
        {optional && (
          <span className="ml-1 font-body-sm text-body-sm font-normal text-on-surface-variant">
            (opsiyonel)
          </span>
        )}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 font-body-sm text-body-sm text-destructive">
          <CircleAlert className="size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <p className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">
      {children}
    </p>
  );
}

/**
 * Müşteri tarafı (profil, sepet) adres ekleme / düzenleme modalı.
 * `onSave(values, form)` backend alanlarıyla çağrılır (corporate kapalıysa
 * şirket ve vergi bilgileri boş gönderilir).
 */
export function SiteAddressFormDialog({
  open,
  onOpenChange,
  initialValues,
  onSave,
  pending = false,
  description,
  defaultType,
}) {
  const formId = useId();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(initialValues, defaultType),
  });
  const errors = form.formState.errors;
  const addressType = useWatch({ control: form.control, name: "address_type" });
  const corporate = useWatch({ control: form.control, name: "corporate" });
  const title = useWatch({ control: form.control, name: "title" });
  const countryValue = useWatch({ control: form.control, name: "country" });
  const cityValue = useWatch({ control: form.control, name: "city" });
  const turkey = isTurkey(countryValue);
  const isBilling = addressType !== ADDRESS_TYPES.SHIPPING;
  const isEdit = Boolean(initialValues?.id);

  const onSubmit = form.handleSubmit((values) => {
    const keepCorporate = values.address_type !== ADDRESS_TYPES.SHIPPING && values.corporate;
    const { corporate: _corporate, ...rest } = values;
    onSave(
      {
        ...rest,
        phone: cleanAddressPhone(values.phone),
        company_name: keepCorporate ? values.company_name : "",
        tax_office: keepCorporate ? values.tax_office : "",
        tax_number: keepCorporate ? values.tax_number : "",
      },
      form
    );
  });

  const field = (name) => ({
    id: `${formId}-${name}`,
    "aria-invalid": Boolean(errors[name]),
    className: inputClass,
    ...form.register(name),
  });

  return (
    <SiteModal
      description={description ?? (isEdit ? "Adres bilgilerinizi güncelleyin." : "Teslimat veya fatura adresinizi ekleyin.")}
      dismissible={!pending}
      footer={
        <>
          <button
            className={siteModalSecondaryButton}
            disabled={pending}
            onClick={() => onOpenChange(false)}
            type="button"
          >
            Vazgeç
          </button>
          <button className={siteModalPrimaryButton} disabled={pending} form={formId} type="submit">
            {pending && <LoaderCircle className="size-4 animate-spin" />}
            {pending ? "Kaydediliyor..." : isEdit ? "Değişiklikleri Kaydet" : "Adresi Kaydet"}
          </button>
        </>
      }
      icon={MapPin}
      onOpenChange={onOpenChange}
      open={open}
      size="lg"
      title={isEdit ? "Adresi Düzenle" : "Yeni Adres"}
    >
      <form className="flex flex-col gap-7" id={formId} noValidate onSubmit={onSubmit}>
        {/* Adres tipi */}
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Adres tipi</legend>
          <SectionTitle>Adres Tipi</SectionTitle>
          <Controller
            control={form.control}
            name="address_type"
            render={({ field: typeField }) => (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {TYPE_OPTIONS.map((option) => {
                  const selected = typeField.value === option.value;
                  return (
                    <label
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition-colors sm:flex-col sm:items-start sm:gap-2",
                        selected
                          ? "border-primary bg-blush-surface/70"
                          : "border-border-delicate hover:bg-canvas-cream"
                      )}
                      key={option.value}
                    >
                      <input
                        checked={selected}
                        className="sr-only"
                        name={`${formId}-type`}
                        onChange={() => typeField.onChange(option.value)}
                        type="radio"
                      />
                      <option.icon
                        className={cn("size-5 shrink-0", selected ? "text-primary" : "text-accent-gold")}
                      />
                      <span className="min-w-0">
                        <span className="block font-label-md text-label-md font-semibold text-primary">
                          {option.label}
                        </span>
                        <span className="block font-body-sm text-body-sm text-on-surface-variant">
                          {option.hint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          />
        </fieldset>

        {/* Başlık + kişi */}
        <div className="flex flex-col gap-4">
          <SectionTitle>Alıcı Bilgileri</SectionTitle>
          <Field error={errors.title?.message} htmlFor={`${formId}-title`} label="Adres başlığı" optional>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input {...field("title")} placeholder="Örn. Ev, İş" />
              <div className="flex gap-2">
                {TITLE_CHIPS.map((chip) => (
                  <button
                    className={cn(
                      "h-10 rounded-full border px-4 font-label-md text-label-md transition-colors",
                      title === chip
                        ? "border-primary bg-primary text-on-primary"
                        : "border-border-delicate text-on-surface-variant hover:bg-canvas-cream"
                    )}
                    key={chip}
                    onClick={() => form.setValue("title", chip, { shouldDirty: true })}
                    type="button"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field error={errors.first_name?.message} htmlFor={`${formId}-first_name`} label="Ad">
              <input {...field("first_name")} autoComplete="given-name" />
            </Field>
            <Field error={errors.last_name?.message} htmlFor={`${formId}-last_name`} label="Soyad">
              <input {...field("last_name")} autoComplete="family-name" />
            </Field>
          </div>
          <Field error={errors.phone?.message} htmlFor={`${formId}-phone`} label="Telefon" optional>
            <Controller
              control={form.control}
              name="phone"
              render={({ field: phoneField }) => (
                <PhoneInput
                  autoComplete="tel"
                  id={`${formId}-phone`}
                  inputClassName="h-12 rounded-xl border-0 bg-canvas-cream px-4 font-body-md text-body-md md:text-body-md text-on-surface outline-none focus-visible:bg-canvas-pure focus-visible:ring-2 focus-visible:ring-ring/20"
                  onChange={phoneField.onChange}
                  selectClassName="w-auto rounded-xl border-0 bg-canvas-cream px-3 text-sm font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring/20"
                  value={phoneField.value}
                />
              )}
            />
          </Field>
        </div>

        {/* Adres */}
        <div className="flex flex-col gap-4">
          <SectionTitle>Adres</SectionTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field error={errors.city?.message} htmlFor={`${formId}-city`} label="İl">
              {turkey ? (
                <select {...field("city")} autoComplete="address-level1">
                  <option value="">İl seçin</option>
                  {cityValue && !TR_PROVINCES.includes(cityValue) && (
                    <option value={cityValue}>{cityValue}</option>
                  )}
                  {TR_PROVINCES.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
              ) : (
                <input {...field("city")} autoComplete="address-level1" placeholder="İstanbul" />
              )}
            </Field>
            <Field error={errors.district?.message} htmlFor={`${formId}-district`} label="İlçe">
              <input {...field("district")} autoComplete="address-level2" placeholder="Kadıköy" />
            </Field>
          </div>
          <Field error={errors.address?.message} htmlFor={`${formId}-address`} label="Açık adres">
            <textarea
              {...form.register("address")}
              aria-invalid={Boolean(errors.address)}
              autoComplete="street-address"
              className={cn(inputClass, "h-auto min-h-24 resize-y py-3")}
              id={`${formId}-address`}
              placeholder="Mahalle, cadde/sokak, bina no, daire no"
              rows={3}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field error={errors.postal_code?.message} htmlFor={`${formId}-postal_code`} label="Posta kodu" optional>
              <input {...field("postal_code")} autoComplete="postal-code" inputMode="numeric" placeholder="34000" />
            </Field>
            <Field error={errors.country?.message} htmlFor={`${formId}-country`} label="Ülke">
              <input {...field("country")} autoComplete="country-name" />
            </Field>
          </div>
        </div>

        {/* Fatura */}
        {isBilling && (
          <div className="flex flex-col gap-4 rounded-2xl bg-surface-container-low p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <SectionTitle>Fatura Tipi</SectionTitle>
                <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                  {corporate
                    ? "Fatura şirket adına düzenlenir."
                    : "Fatura yukarıdaki ad-soyad ile bireysel olarak düzenlenir."}
                </p>
              </div>
              <Controller
                control={form.control}
                name="corporate"
                render={({ field: corporateField }) => (
                  <div className="flex shrink-0 rounded-full bg-canvas-pure p-1 shadow-sm">
                    {[
                      { value: false, label: "Bireysel" },
                      { value: true, label: "Kurumsal" },
                    ].map((option) => (
                      <button
                        aria-pressed={corporateField.value === option.value}
                        className={cn(
                          "h-9 rounded-full px-4 font-label-md text-label-md font-semibold transition-colors",
                          corporateField.value === option.value
                            ? "bg-primary text-on-primary"
                            : "text-on-surface-variant hover:text-primary"
                        )}
                        key={option.label}
                        onClick={() => corporateField.onChange(option.value)}
                        type="button"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              />
            </div>
            {corporate && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  className="sm:col-span-2"
                  error={errors.company_name?.message}
                  htmlFor={`${formId}-company_name`}
                  label="Şirket unvanı"
                >
                  <input {...field("company_name")} autoComplete="organization" />
                </Field>
                <Field error={errors.tax_office?.message} htmlFor={`${formId}-tax_office`} label="Vergi dairesi">
                  <input {...field("tax_office")} />
                </Field>
                <Field error={errors.tax_number?.message} htmlFor={`${formId}-tax_number`} label="Vergi / TC kimlik no">
                  <input {...field("tax_number")} inputMode="numeric" maxLength={11} />
                </Field>
              </div>
            )}
          </div>
        )}

        {errors.root && (
          <p className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 font-body-sm text-body-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            {errors.root.message}
          </p>
        )}
      </form>
    </SiteModal>
  );
}
