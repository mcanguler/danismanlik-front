"use client";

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
import { toast } from "@/components/ui/toast";
import { applyApiErrorToForm } from "@/lib/form-api-error";
import {
  consultantIdField,
  createForEachDay,
  dayOfWeekField,
  daysField,
  multiDayResultMessage,
  SCHEDULE_DAYS,
  scheduleDayLabel,
  TIME_STEP_SECONDS,
} from "@/lib/schedule-form";
import {
  ConsultantSelectField,
  DayCheckboxGroup,
  ScheduleHelpText,
  scheduleSelectClassName,
} from "@/components/schedule/schedule-fields";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

// Sunucu alan adlarını formdaki alanlara eşler.
const SERVER_FIELD_ALIASES = {
  day_of_week: "days",
  start_at: "start_time",
  end_at: "end_time",
};

function buildSchema({ isEdit, withConsultant, withActive, timeOrderMessage }) {
  return z
    .object({
      ...(withConsultant ? { consultant_id: consultantIdField() } : {}),
      ...(isEdit ? { day_of_week: dayOfWeekField() } : { days: daysField() }),
      start_time: z
        .string()
        .min(1, "Başlangıç saati zorunludur")
        .regex(timeRegex, "Geçerli bir başlangıç saati girin"),
      end_time: z
        .string()
        .min(1, "Bitiş saati zorunludur")
        .regex(timeRegex, "Geçerli bir bitiş saati girin"),
      ...(withActive ? { is_active: z.boolean() } : {}),
    })
    .refine((data) => data.end_time > data.start_time, {
      message: timeOrderMessage,
      path: ["end_time"],
    });
}

function toFormValues(item, { isEdit, withConsultant, withActive }) {
  return {
    ...(withConsultant ? { consultant_id: item?.consultant_id ?? "" } : {}),
    ...(isEdit ? { day_of_week: item?.day_of_week ?? "" } : { days: [] }),
    start_time: item?.start_time ?? "",
    end_time: item?.end_time ?? "",
    ...(withActive ? { is_active: item ? Boolean(item.is_active) : true } : {}),
  };
}

/**
 * Haftalık tekrarlanan kayıtlar (çalışma saati, mola) için ortak form.
 * - "Yeni" modunda çoklu gün seçilir; her gün için ayrı POST atılır.
 * - "Düzenle" modunda tek gün seçilir.
 * - `fixedConsultantId` verilirse danışman seçimi gösterilmez (danışman paneli).
 */
export function WeeklySlotForm({
  isEdit,
  item,
  create,
  update,
  listPath,
  entityLabel,
  timeOrderMessage,
  withActive = false,
  activeDescription,
  helpText,
  fixedConsultantId,
  fixedConsultantLabel,
}) {
  const router = useRouter();
  const withConsultant = fixedConsultantId === undefined;
  const [options] = useState(() => ({
    isEdit,
    withConsultant,
    withActive,
    timeOrderMessage,
  }));
  const [schema] = useState(() => buildSchema(options));
  const fieldNames = Object.keys(schema.shape);
  const [batchPending, setBatchPending] = useState(false);
  const mutation = isEdit ? update : create;
  const isPending = mutation.isPending || batchPending;

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(item, options),
  });

  const handleError = (error) => {
    applyApiErrorToForm(form, error, fieldNames, SERVER_FIELD_ALIASES);
  };

  const buildBase = (values) => ({
    consultant_id: withConsultant
      ? Number(values.consultant_id)
      : fixedConsultantId,
    start_time: values.start_time,
    end_time: values.end_time,
    ...(withActive ? { is_active: values.is_active } : {}),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const base = buildBase(values);

    if (isEdit) {
      update.mutate(
        {
          id: item.id,
          payload: { ...base, day_of_week: Number(values.day_of_week) },
        },
        {
          onSuccess: () => {
            toast.add({ title: `${entityLabel} güncellendi`, type: "success" });
            router.push(listPath);
          },
          onError: handleError,
        }
      );
      return;
    }

    const days = [...values.days].map(Number).sort((a, b) => a - b);

    if (days.length === 1) {
      create.mutate(
        { ...base, day_of_week: days[0] },
        {
          onSuccess: () => {
            toast.add({ title: `${entityLabel} eklendi`, type: "success" });
            router.push(listPath);
          },
          onError: handleError,
        }
      );
      return;
    }

    setBatchPending(true);
    const result = await createForEachDay(
      days,
      (day) => ({ ...base, day_of_week: day }),
      create.mutateAsync
    );
    setBatchPending(false);

    if (result.failed.length === 0) {
      toast.add({
        title: `${result.created.length} kayıt eklendi`,
        description: result.created.map(scheduleDayLabel).join(", "),
        type: "success",
      });
      router.push(listPath);
      return;
    }

    // Eklenen günler seçimden çıkarılır; yeniden gönderimde çift kayıt oluşmaz.
    form.setValue(
      "days",
      result.failed.map(({ day }) => day)
    );
    const message = multiDayResultMessage(result);
    form.setError("root", { message });
    toast.add({
      title:
        result.created.length > 0
          ? `${result.created.length} kayıt eklendi, ${result.failed.length} gün hata verdi`
          : "Kayıt eklenemedi",
      description: message,
      type: result.created.length > 0 ? "warning" : "error",
    });
  });

  const errors = form.formState.errors;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {helpText && <ScheduleHelpText>{helpText}</ScheduleHelpText>}
      {withConsultant ? (
        <Controller
          control={form.control}
          name="consultant_id"
          render={({ field }) => (
            <ConsultantSelectField field={field} error={errors.consultant_id} />
          )}
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label>Danışman</Label>
          <p className="text-sm text-muted-foreground">
            {fixedConsultantLabel}
          </p>
        </div>
      )}
      {isEdit ? (
        <Controller
          control={form.control}
          name="day_of_week"
          render={({ field }) => (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="day_of_week">Gün</Label>
              <select
                id="day_of_week"
                className={scheduleSelectClassName}
                aria-invalid={Boolean(errors.day_of_week)}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              >
                <option value="">Gün seçin</option>
                {SCHEDULE_DAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
              {errors.day_of_week && (
                <p className="text-xs text-destructive">
                  {errors.day_of_week.message}
                </p>
              )}
            </div>
          )}
        />
      ) : (
        <Controller
          control={form.control}
          name="days"
          render={({ field }) => (
            <DayCheckboxGroup
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={errors.days}
            />
          )}
        />
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="start_time">Başlangıç Saati</Label>
          <Input
            id="start_time"
            type="time"
            step={TIME_STEP_SECONDS}
            aria-invalid={Boolean(errors.start_time)}
            {...form.register("start_time")}
          />
          {errors.start_time && (
            <p className="text-xs text-destructive">
              {errors.start_time.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="end_time">Bitiş Saati</Label>
          <Input
            id="end_time"
            type="time"
            step={TIME_STEP_SECONDS}
            aria-invalid={Boolean(errors.end_time)}
            {...form.register("end_time")}
          />
          {errors.end_time && (
            <p className="text-xs text-destructive">
              {errors.end_time.message}
            </p>
          )}
        </div>
      </div>
      {withActive && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor="is_active">Aktif</Label>
            {activeDescription && (
              <p className="text-xs text-muted-foreground">
                {activeDescription}
              </p>
            )}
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
      )}
      {errors.root && (
        <p className="text-sm text-destructive" role="alert">
          {errors.root.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={isPending} className="h-10">
          {isPending && <LoaderCircle className="size-4 animate-spin" />}
          {isPending ? "Kaydediliyor..." : isEdit ? "Kaydet" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
