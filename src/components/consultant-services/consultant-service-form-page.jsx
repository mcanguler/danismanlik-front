"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { useConsultantsQuery } from "@/lib/consultants";
import { useServicesQuery } from "@/lib/services";
import {
  useConsultantServicesQuery,
  useCreateConsultantService,
  useUpdateConsultantService,
} from "@/lib/consultant-services";
import { AdminFormPage } from "@/components/admin/admin-form-page";
import {
  BREAK_DURATION_MAX_MINUTES,
  DURATION_MAX_MINUTES,
  consultantServiceNumberFields,
} from "@/components/consultant-services/consultant-service-fields";

const LIST_PATH = "/dashboard/admin/danisman-hizmetleri";

const selectClassName =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

const consultantServiceSchema = z.object({
  consultant_id: z.coerce
    .number({ message: "Danışman seçin" })
    .int({ message: "Danışman seçin" })
    .min(1, "Danışman seçin"),
  service_id: z.coerce
    .number({ message: "Hizmet seçin" })
    .int({ message: "Hizmet seçin" })
    .min(1, "Hizmet seçin"),
  ...consultantServiceNumberFields,
  is_active: z.boolean(),
});

function toFormValues(consultantService) {
  return {
    consultant_id: consultantService?.consultant_id ?? "",
    service_id: consultantService?.service_id ?? "",
    price: consultantService?.price ?? "",
    duration: consultantService?.duration ?? "",
    break_duration: consultantService?.break_duration ?? 0,
    is_active: consultantService ? Boolean(consultantService.is_active) : true,
  };
}

const SUGGESTION_NOTE = "Diğer atamalardan önerildi, değiştirebilirsiniz";

/** Aynı hizmetin mevcut atamalarından (önce aktif, sonra en yeni) öneri çıkarır. */
function suggestionFor(assignments, serviceId) {
  if (!serviceId) return null;
  const matches = assignments.filter(
    (item) => String(item.service_id) === String(serviceId)
  );
  if (matches.length === 0) return null;
  const source = matches.find((item) => item.is_active) ?? matches[0];
  const price = Number(source.price);
  const duration = Number(source.duration);
  return {
    price: Number.isFinite(price) ? String(price) : "",
    duration: Number.isFinite(duration) && duration > 0 ? String(duration) : "",
  };
}

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

function SelectField({ id, label, loading, error, children, ...selectProps }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {loading ? (
        <div className="flex h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Yükleniyor...
        </div>
      ) : (
        <select
          id={id}
          className={selectClassName}
          aria-invalid={Boolean(error)}
          {...selectProps}
        >
          {children}
        </select>
      )}
      {error && <p className="text-xs text-destructive">{error.message}</p>}
    </div>
  );
}

export function ConsultantServiceCreatePage() {
  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Danışman Hizmetleri"
      title="Yeni Danışman Hizmeti"
      description="Danışmana hizmet atayın"
      cardTitle="Atama Bilgileri"
    >
      <ConsultantServiceForm isEdit={false} item={null} />
    </AdminFormPage>
  );
}

export function ConsultantServiceEditPage({ id }) {
  const query = useConsultantServicesQuery();
  const item = (query.data ?? []).find((x) => String(x.id) === String(id));

  if (query.isPending) {
    return (
      <AdminFormPage
        backHref={LIST_PATH}
        backLabel="Danışman Hizmetleri"
        title="Danışman Hizmetini Düzenle"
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
        backHref={LIST_PATH}
        backLabel="Danışman Hizmetleri"
        title="Danışman Hizmetini Düzenle"
      >
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="text-sm text-destructive">
            {getErrorMessage(query.error)}
          </p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Tekrar Dene
          </Button>
        </div>
      </AdminFormPage>
    );
  }

  if (!item) {
    return (
      <AdminFormPage
        backHref={LIST_PATH}
        backLabel="Danışman Hizmetleri"
        title="Danışman Hizmetini Düzenle"
      >
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="text-sm text-muted-foreground">Kayıt bulunamadı.</p>
          <Link
            className="text-sm text-muted-foreground hover:text-foreground"
            href={LIST_PATH}
          >
            ← Listeye Dön
          </Link>
        </div>
      </AdminFormPage>
    );
  }

  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Danışman Hizmetleri"
      title="Danışman Hizmetini Düzenle"
      description={`${item.consultantName} · ${item.serviceName}`}
      cardTitle="Atama Bilgileri"
    >
      <ConsultantServiceForm key={item.id} isEdit item={item} />
    </AdminFormPage>
  );
}

function ConsultantServiceForm({ isEdit, item }) {
  const router = useRouter();
  const create = useCreateConsultantService();
  const update = useUpdateConsultantService();
  const mutation = isEdit ? update : create;
  const fieldNames = Object.keys(consultantServiceSchema.shape);

  const consultantsQuery = useConsultantsQuery();
  const servicesQuery = useServicesQuery();
  const consultants = consultantsQuery.data ?? [];
  const services = servicesQuery.data ?? [];
  // Yeni atamada fiyat/süre önerisi için mevcut atamalar (liste önbelleğiyle ortak).
  const assignmentsQuery = useConsultantServicesQuery({}, { enabled: !isEdit });
  const [suggested, setSuggested] = useState(null);

  const form = useForm({
    resolver: zodResolver(consultantServiceSchema),
    defaultValues: toFormValues(item),
  });

  // Fiyat/süre boşsa (ya da önceki öneriden değişmemişse) aynı hizmetin
  // başka bir atamasındaki değerlerle doldurulur.
  const applySuggestion = (serviceId) => {
    if (isEdit) return;
    const next = suggestionFor(assignmentsQuery.data ?? [], serviceId);
    const applied = {};
    for (const key of ["price", "duration"]) {
      const current = String(form.getValues(key) ?? "").trim();
      const wasSuggested = suggested?.[key] !== undefined && current === suggested[key];
      if (current !== "" && !wasSuggested) continue;
      const value = next?.[key] ?? "";
      if (wasSuggested || value !== "") {
        form.setValue(key, value, { shouldDirty: true });
      }
      if (value !== "") applied[key] = value;
    }
    setSuggested(Object.keys(applied).length > 0 ? applied : null);
  };

  const handleError = (error) => {
    if (error instanceof ApiError) {
      for (const [field, messages] of Object.entries(error.errors ?? {})) {
        if (fieldNames.includes(field)) {
          const message = Array.isArray(messages) ? messages[0] : messages;
          form.setError(field, { message });
        }
      }
      form.setError("root", { message: error.message });
    } else {
      form.setError("root", { message: getErrorMessage(error) });
    }
  };

  const onSubmit = form.handleSubmit((values) => {
    const payload = {
      consultant_id: Number(values.consultant_id),
      service_id: Number(values.service_id),
      price: Number(values.price),
      duration: Number(values.duration),
      break_duration: Number(values.break_duration),
      is_active: values.is_active,
    };
    if (isEdit) {
      update.mutate(
        { id: item.id, payload },
        {
          onSuccess: () => {
            toast.add({
              title: "Danışman hizmeti güncellendi",
              type: "success",
            });
            router.push(LIST_PATH);
          },
          onError: handleError,
        }
      );
      return;
    }
    create.mutate(payload, {
      onSuccess: () => {
        toast.add({ title: "Danışman hizmeti oluşturuldu", type: "success" });
        router.push(LIST_PATH);
      },
      onError: handleError,
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Controller
        control={form.control}
        name="consultant_id"
        render={({ field }) => (
          <SelectField
            id="consultant_id"
            label="Danışman"
            loading={consultantsQuery.isPending}
            error={form.formState.errors.consultant_id}
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
          >
            <option value="">Danışman seçin</option>
            {consultants.map((consultant) => (
              <option key={consultant.id} value={consultant.id}>
                {consultant.name}
              </option>
            ))}
          </SelectField>
        )}
      />
      <Controller
        control={form.control}
        name="service_id"
        render={({ field }) => (
          <SelectField
            id="service_id"
            label="Hizmet"
            loading={servicesQuery.isPending}
            error={form.formState.errors.service_id}
            name={field.name}
            value={field.value}
            onChange={(event) => {
              field.onChange(event);
              applySuggestion(event.target.value);
            }}
            onBlur={field.onBlur}
          >
            <option value="">Hizmet seçin</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </SelectField>
        )}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="price">Fiyat (TL)</Label>
        <Input
          id="price"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          placeholder="Örn. 150"
          aria-describedby="price-help"
          aria-invalid={Boolean(form.formState.errors.price)}
          {...form.register("price")}
        />
        <p id="price-help" className="text-xs text-muted-foreground">
          Zorunlu. 0 girilirse seans ücretsiz olur.
        </p>
        {suggested?.price !== undefined && (
          <p className="text-xs text-primary" data-testid="price-suggestion">
            {SUGGESTION_NOTE}
          </p>
        )}
        {form.formState.errors.price && (
          <p className="text-xs text-destructive">
            {form.formState.errors.price.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="duration">
          Süre (dakika, en fazla {DURATION_MAX_MINUTES})
        </Label>
        <Input
          id="duration"
          type="number"
          inputMode="numeric"
          min="1"
          max={DURATION_MAX_MINUTES}
          step="1"
          placeholder="Örn. 60"
          aria-invalid={Boolean(form.formState.errors.duration)}
          {...form.register("duration")}
        />
        {suggested?.duration !== undefined && (
          <p className="text-xs text-primary" data-testid="duration-suggestion">
            {SUGGESTION_NOTE}
          </p>
        )}
        {form.formState.errors.duration && (
          <p className="text-xs text-destructive">
            {form.formState.errors.duration.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="break_duration">
          Mola Süresi (dakika, en fazla {BREAK_DURATION_MAX_MINUTES})
        </Label>
        <Input
          id="break_duration"
          type="number"
          inputMode="numeric"
          min="0"
          max={BREAK_DURATION_MAX_MINUTES}
          step="1"
          placeholder="Örn. 15"
          aria-invalid={Boolean(form.formState.errors.break_duration)}
          {...form.register("break_duration")}
        />
        {form.formState.errors.break_duration && (
          <p className="text-xs text-destructive">
            {form.formState.errors.break_duration.message}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="is_active">Aktif</Label>
          <p className="text-xs text-muted-foreground">
            Atamanın aktif/pasif durumu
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
    </form>
  );
}
