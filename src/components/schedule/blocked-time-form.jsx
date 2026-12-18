"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { applyApiErrorToForm } from "@/lib/form-api-error";
import {
  BLOCKED_TIME_HELP_TEXT,
  CONSULTANT_REQUIRED_MESSAGE,
  localNowDateTime,
  PAST_BLOCKED_TIME_MESSAGE,
  toLocalDateTimeInput,
  useLocalNow,
} from "@/lib/schedule-form";
import {
  ConsultantSelectField,
  ScheduleHelpText,
} from "@/components/schedule/schedule-fields";

const dateTimeLocalRegex = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const ALL_DAY_START = "00:00";
const ALL_DAY_END = "23:59";

function requireValue(ctx, value, path, regex, requiredMessage, invalidMessage) {
  if (!value) {
    ctx.addIssue({ code: "custom", path: [path], message: requiredMessage });
    return false;
  }
  if (!regex.test(value)) {
    ctx.addIssue({ code: "custom", path: [path], message: invalidMessage });
    return false;
  }
  return true;
}

function buildSchema({ withConsultant }) {
  return z
    .object({
      consultant_id: withConsultant
        ? z.coerce
            .number({ message: CONSULTANT_REQUIRED_MESSAGE })
            .int({ message: CONSULTANT_REQUIRED_MESSAGE })
            .min(1, CONSULTANT_REQUIRED_MESSAGE)
        : z.any(),
      all_day: z.boolean(),
      start_at: z.string(),
      end_at: z.string(),
      start_date: z.string(),
      end_date: z.string(),
      reason: z.string().max(255, "Sebep en fazla 255 karakter olabilir"),
    })
    .superRefine((data, ctx) => {
      if (data.all_day) {
        const startOk = requireValue(
          ctx,
          data.start_date,
          "start_date",
          dateRegex,
          "Başlangıç tarihi zorunludur",
          "Geçerli bir başlangıç tarihi girin"
        );
        const endOk = requireValue(
          ctx,
          data.end_date,
          "end_date",
          dateRegex,
          "Bitiş tarihi zorunludur",
          "Geçerli bir bitiş tarihi girin"
        );
        if (startOk && endOk && data.end_date < data.start_date) {
          ctx.addIssue({
            code: "custom",
            path: ["end_date"],
            message: "Bitiş tarihi başlangıç tarihinden önce olamaz",
          });
        }
        return;
      }
      const startOk = requireValue(
        ctx,
        data.start_at,
        "start_at",
        dateTimeLocalRegex,
        "Başlangıç tarihi zorunludur",
        "Geçerli bir başlangıç tarihi girin"
      );
      const endOk = requireValue(
        ctx,
        data.end_at,
        "end_at",
        dateTimeLocalRegex,
        "Bitiş tarihi zorunludur",
        "Geçerli bir bitiş tarihi girin"
      );
      if (startOk && endOk && data.end_at <= data.start_at) {
        ctx.addIssue({
          code: "custom",
          path: ["end_at"],
          message: "Bitiş tarihi başlangıçtan sonra olmalıdır",
        });
      }
    });
}

function isAllDayRange(start, end) {
  return (
    start?.slice(11, 16) === ALL_DAY_START &&
    end?.slice(11, 16) === ALL_DAY_END
  );
}

function toFormValues(item) {
  const start = item?.start_at ? item.start_at.slice(0, 16).replace(" ", "T") : "";
  const end = item?.end_at ? item.end_at.slice(0, 16).replace(" ", "T") : "";
  return {
    consultant_id: item?.consultant_id ?? "",
    all_day: Boolean(item) && isAllDayRange(start, end),
    start_at: start,
    end_at: end,
    start_date: start.slice(0, 10),
    end_date: end.slice(0, 10),
    reason: item?.reason ?? "",
  };
}

function toPayloadDateTime(localValue) {
  return `${localValue.replace("T", " ")}:00`;
}

/** Bir sonraki tam dakika ("YYYY-MM-DDTHH:MM"). */
function nextMinuteDateTime() {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setMinutes(date.getMinutes() + 1);
  return toLocalDateTimeInput(date);
}

/**
 * Kapalı zaman formu (yönetici + danışman).
 * - Geçmiş başlangıç istemci tarafında engellenir (istek gönderilmez).
 * - "Tüm gün" açıkken yalnızca tarihler seçilir; 00:00–23:59 gönderilir.
 */
export function BlockedTimeForm({
  isEdit,
  item,
  create,
  update,
  listPath,
  fixedConsultantId,
  fixedConsultantLabel,
}) {
  const router = useRouter();
  const withConsultant = fixedConsultantId === undefined;
  const [schema] = useState(() => buildSchema({ withConsultant }));
  const [initialValues] = useState(() => toFormValues(item));
  const mutation = isEdit ? update : create;
  const now = useLocalNow();

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
  });
  const errors = form.formState.errors;
  const [allDay, startAt, startDate] = useWatch({
    control: form.control,
    name: ["all_day", "start_at", "start_date"],
  });

  // Düzenlemede mevcut (geçmiş) başlangıç değiştirilmeden kaydedilebilir.
  const originalStart = isEdit ? initialValues.start_at : null;
  const minStartAt =
    now && originalStart && originalStart < now ? originalStart : now;
  const minStartDate = minStartAt ? minStartAt.slice(0, 10) : "";

  const handleError = (error) => {
    const aliases = form.getValues("all_day")
      ? { start_at: "start_date", end_at: "end_date" }
      : {};
    applyApiErrorToForm(
      form,
      error,
      ["consultant_id", "start_at", "end_at", "start_date", "end_date", "reason"],
      aliases
    );
  };

  const onSubmit = form.handleSubmit((values) => {
    const nowValue = localNowDateTime();
    const today = nowValue.slice(0, 10);
    let start;
    let end;

    if (values.all_day) {
      start = `${values.start_date}T${ALL_DAY_START}`;
      end = `${values.end_date}T${ALL_DAY_END}`;
      const unchanged = isEdit && start === originalStart;
      if (!unchanged && values.start_date < today) {
        form.setError("start_date", { message: PAST_BLOCKED_TIME_MESSAGE });
        return;
      }
      // Bugün seçildiyse 00:00 geçmişte kalır; kapalılık şimdiden başlar.
      if (!unchanged && values.start_date === today) {
        start = nextMinuteDateTime();
      }
    } else {
      start = values.start_at;
      end = values.end_at;
      const unchanged = isEdit && start === originalStart;
      if (!unchanged && start < nowValue) {
        form.setError("start_at", { message: PAST_BLOCKED_TIME_MESSAGE });
        return;
      }
    }

    const payload = {
      consultant_id: withConsultant
        ? Number(values.consultant_id)
        : fixedConsultantId,
      start_at: toPayloadDateTime(start),
      end_at: toPayloadDateTime(end),
      reason: values.reason.trim() ? values.reason.trim() : null,
    };

    if (isEdit) {
      update.mutate(
        { id: item.id, payload },
        {
          onSuccess: () => {
            toast.add({ title: "Kapalı zaman güncellendi", type: "success" });
            router.push(listPath);
          },
          onError: handleError,
        }
      );
      return;
    }
    create.mutate(payload, {
      onSuccess: () => {
        toast.add({ title: "Kapalı zaman eklendi", type: "success" });
        router.push(listPath);
      },
      onError: handleError,
    });
  });

  const handleAllDayChange = (checked, onChange) => {
    onChange(checked);
    form.clearErrors(["start_at", "end_at", "start_date", "end_date"]);
    const values = form.getValues();
    if (checked) {
      if (!values.start_date && values.start_at) {
        form.setValue("start_date", values.start_at.slice(0, 10));
      }
      if (!values.end_date && values.end_at) {
        form.setValue("end_date", values.end_at.slice(0, 10));
      }
    } else {
      if (!values.start_at && values.start_date) {
        form.setValue("start_at", `${values.start_date}T09:00`);
      }
      if (!values.end_at && values.end_date) {
        form.setValue("end_at", `${values.end_date}T18:00`);
      }
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <ScheduleHelpText>{BLOCKED_TIME_HELP_TEXT}</ScheduleHelpText>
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
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="all_day">Tüm gün</Label>
          <p className="text-xs text-muted-foreground">
            Açıkken yalnızca tarih seçilir; gün 00:00–23:59 arası kapatılır.
          </p>
        </div>
        <Controller
          control={form.control}
          name="all_day"
          render={({ field }) => (
            <Switch
              id="all_day"
              checked={field.value}
              onCheckedChange={(checked) =>
                handleAllDayChange(checked, field.onChange)
              }
            />
          )}
        />
      </div>
      {allDay ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="start_date">Başlangıç Tarihi</Label>
            <Input
              id="start_date"
              type="date"
              min={minStartDate || undefined}
              aria-invalid={Boolean(errors.start_date)}
              {...form.register("start_date")}
            />
            {errors.start_date && (
              <p className="text-xs text-destructive">
                {errors.start_date.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="end_date">Bitiş Tarihi</Label>
            <Input
              id="end_date"
              type="date"
              min={startDate || minStartDate || undefined}
              aria-invalid={Boolean(errors.end_date)}
              {...form.register("end_date")}
            />
            {errors.end_date && (
              <p className="text-xs text-destructive">
                {errors.end_date.message}
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="start_at">Başlangıç</Label>
            <Input
              id="start_at"
              type="datetime-local"
              min={minStartAt || undefined}
              aria-invalid={Boolean(errors.start_at)}
              {...form.register("start_at")}
            />
            {errors.start_at && (
              <p className="text-xs text-destructive">
                {errors.start_at.message}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="end_at">Bitiş</Label>
            <Input
              id="end_at"
              type="datetime-local"
              min={startAt || minStartAt || undefined}
              aria-invalid={Boolean(errors.end_at)}
              {...form.register("end_at")}
            />
            {errors.end_at && (
              <p className="text-xs text-destructive">
                {errors.end_at.message}
              </p>
            )}
          </div>
        </>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="reason">Sebep</Label>
        <Textarea
          id="reason"
          rows={2}
          placeholder="Örn. Eğitim, izin (opsiyonel)"
          maxLength={255}
          {...form.register("reason")}
        />
        {errors.reason && (
          <p className="text-xs text-destructive">{errors.reason.message}</p>
        )}
      </div>
      {errors.root && (
        <p className="text-sm text-destructive" role="alert">
          {errors.root.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={mutation.isPending} className="h-10">
          {mutation.isPending && (
            <LoaderCircle className="size-4 animate-spin" />
          )}
          {mutation.isPending ? "Kaydediliyor..." : isEdit ? "Kaydet" : "Ekle"}
        </Button>
      </div>
    </form>
  );
}
