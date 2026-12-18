"use client";

import { Info, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useConsultantsQuery } from "@/lib/consultants";
import {
  SCHEDULE_DAYS,
  WEEKDAY_VALUES,
} from "@/lib/schedule-form";
import { cn } from "@/lib/utils";

export const scheduleSelectClassName =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

/** Mola / kapalı zaman farkını anlatan kısa yardım metni. */
export function ScheduleHelpText({ children, className }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground",
        className
      )}
      data-testid="schedule-help-text"
    >
      <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Form içinde danışman seçimi (yönetici). */
export function ConsultantSelectField({ field, error }) {
  const consultantsQuery = useConsultantsQuery();
  const consultants = consultantsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="consultant_id">Danışman</Label>
      {consultantsQuery.isPending ? (
        <div className="flex h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Yükleniyor...
        </div>
      ) : (
        <select
          id="consultant_id"
          className={scheduleSelectClassName}
          aria-invalid={Boolean(error)}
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
        </select>
      )}
      {error && <p className="text-xs text-destructive">{error.message}</p>}
    </div>
  );
}

/** Liste ekranlarında danışman filtresi (yönetici). */
export function ConsultantFilterSelect({ value, onChange }) {
  const consultantsQuery = useConsultantsQuery();
  const consultants = [...(consultantsQuery.data ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name, "tr")
  );

  return (
    <select
      aria-label="Danışman filtresi"
      className={cn(scheduleSelectClassName, "w-full sm:w-64")}
      disabled={consultantsQuery.isPending}
      onChange={(event) => onChange(event.target.value)}
      value={value}
    >
      <option value="">Tüm danışmanlar</option>
      {consultants.map((consultant) => (
        <option key={consultant.id} value={String(consultant.id)}>
          {consultant.name}
        </option>
      ))}
    </select>
  );
}

/** "Yeni" formlarında çoklu gün seçimi (onay kutuları + hafta içi kısayolu). */
export function DayCheckboxGroup({ value, onChange, onBlur, error }) {
  const selected = new Set((value ?? []).map(Number));

  const toggle = (day) => {
    const next = new Set(selected);
    if (next.has(day)) next.delete(day);
    else next.add(day);
    onChange([...next].sort((a, b) => a - b));
  };

  return (
    <div
      role="group"
      aria-labelledby="days-label"
      className="flex flex-col gap-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id="days-label" className="text-sm font-medium leading-none">
          Günler
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange([...WEEKDAY_VALUES])}
        >
          Hafta içi (Pzt–Cum)
        </Button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {SCHEDULE_DAYS.map((day) => (
          <label
            key={day.value}
            htmlFor={`day_${day.value}`}
            className="flex cursor-pointer items-center gap-1.5 text-sm"
          >
            <input
              id={`day_${day.value}`}
              type="checkbox"
              name="days"
              value={day.value}
              className="size-4 accent-primary"
              checked={selected.has(day.value)}
              onChange={() => toggle(day.value)}
              onBlur={onBlur}
            />
            {day.label}
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Seçilen her gün için ayrı kayıt oluşturulur.
      </p>
      {error && <p className="text-xs text-destructive">{error.message}</p>}
    </div>
  );
}
