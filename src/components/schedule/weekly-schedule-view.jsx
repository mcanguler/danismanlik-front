"use client";

import Link from "next/link";
import { SCHEDULE_DAYS } from "@/lib/schedule-form";
import { cn } from "@/lib/utils";

/**
 * Basit haftalık görünüm: 7 sütun (Pazartesi–Pazar), her günde saat aralıkları.
 * `items`: { id, day_of_week, start_time, end_time, is_active? }[]
 */
export function WeeklyScheduleView({ items, editHref }) {
  return (
    <div
      className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7"
      data-testid="weekly-schedule"
    >
      {SCHEDULE_DAYS.map((day) => {
        const dayItems = items
          .filter((item) => Number(item.day_of_week) === day.value)
          .sort((a, b) => a.start_time.localeCompare(b.start_time));
        return (
          <section
            key={day.value}
            aria-label={day.label}
            className="flex min-h-28 flex-col rounded-xl border bg-card"
          >
            <h2 className="border-b px-3 py-2 text-sm font-medium">
              {day.label}
            </h2>
            <ul className="flex flex-1 flex-col gap-1.5 p-2">
              {dayItems.length === 0 && (
                <li className="px-1 py-1 text-xs text-muted-foreground">
                  Kayıt yok
                </li>
              )}
              {dayItems.map((item) => {
                const inactive = item.is_active === false;
                return (
                  <li key={item.id}>
                    <Link
                      href={editHref(item)}
                      className={cn(
                        "block rounded-lg border px-2 py-1.5 text-sm tabular-nums transition-colors hover:bg-muted",
                        inactive && "border-dashed text-muted-foreground"
                      )}
                    >
                      {item.start_time}–{item.end_time}
                      {inactive && <span className="ml-1 text-xs">(Pasif)</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
