/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CircleAlert,
  GraduationCap,
  LoaderCircle,
  PlayCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatDateTr, formatPrice } from "@/lib/format";
import { getQueryErrorMessage } from "@/lib/query-errors";
import {
  COURSE_ACCESS_SOURCE_BADGE_CLASSES,
  COURSE_ACCESS_SOURCE_LABELS,
  useCourseSectionsQuery,
  useMyCoursesQuery,
} from "@/lib/courses";

function SourceBadge({ source }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-label-sm text-label-sm font-medium",
        COURSE_ACCESS_SOURCE_BADGE_CLASSES[source] ?? "bg-muted text-muted-foreground"
      )}
    >
      {COURSE_ACCESS_SOURCE_LABELS[source] ?? source}
    </span>
  );
}

function totalLessonCount(sections) {
  return (sections ?? []).reduce((total, section) => total + (section.lessonsCount ?? 0), 0);
}

export function MyCourses() {
  const query = useMyCoursesQuery();
  const accesses = query.data ?? [];

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div>
        <h1 className="font-headline-md text-headline-md tracking-tight text-primary">
          Eğitimlerim
        </h1>
        <p className="mt-0.5 font-body-md text-body-md text-on-surface-variant">
          {accesses.length > 0
            ? `${accesses.length} eğitime erişiminiz var`
            : "Satın aldığınız ve size atanan eğitimler"}
        </p>
      </div>

      <div className="mt-6">
        {query.isPending && (
          <div className="flex justify-center py-16">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {query.isError && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
            <CircleAlert className="size-6 text-destructive" />
            <p className="text-sm text-muted-foreground">
              {getQueryErrorMessage(query.error)}
            </p>
            <Button variant="outline" onClick={() => query.refetch()}>
              Tekrar Dene
            </Button>
          </div>
        )}

        {query.isSuccess && accesses.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-14 text-center">
            <GraduationCap className="size-8 text-muted-foreground" />
            <p className="font-title-sm text-title-sm font-medium">
              Henüz erişiminiz olan bir eğitim bulunmuyor.
            </p>
            <p className="text-sm text-muted-foreground">
              Satın aldığınız veya size atanan eğitimler bu sayfada listelenir.
            </p>
            <Button render={<Link href="/egitimler" />} variant="outline">
              Eğitimleri Keşfet
            </Button>
          </div>
        )}

        {query.isSuccess && accesses.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {accesses.map((access) => {
              const course = access.course;
              if (!course) return null;
              return (
                <CourseAccessCard access={access} course={course} key={access.id} />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** P10-B08: kurs ilerleme çubuğu (yüzde + tamamlanan ders sayısı). */
export function CourseProgressBar({ progress, className }) {
  if (!progress) return null;
  const label = `%${progress.percent} tamamlandı`;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{label}</span>
        {progress.total_lessons > 0 && (
          <span>
            {progress.completed_lessons}/{progress.total_lessons} ders
          </span>
        )}
      </div>
      <Progress aria-label="Kurs ilerlemesi" value={progress.percent} />
    </div>
  );
}

function CourseAccessCard({ access, course }) {
  const sectionsQuery = useCourseSectionsQuery(course.id);
  const lessonCount = totalLessonCount(sectionsQuery.data);
  const sectionCount = sectionsQuery.data?.length ?? 0;
  const progress = access.progress;
  const watchPath = `/dashboard/egitimlerim/${course.id}`;
  const lastLessonId = progress?.last_lesson_id ?? null;
  // P10-B08: "Devam et" son izlenen derse gider; hiç izlenmediyse "İzle".
  const continuePath = lastLessonId
    ? `${watchPath}?lesson=${lastLessonId}`
    : watchPath;

  return (
    <div className="flex overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="relative hidden w-40 shrink-0 bg-muted sm:block">
        {course.image ? (
          <img
            alt={course.title}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            src={course.image}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <GraduationCap aria-hidden="true" className="size-7" />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <Link
            className="line-clamp-2 min-w-0 font-title-md text-title-md font-semibold text-primary hover:text-burgundy-light"
            href={watchPath}
          >
            {course.title}
          </Link>
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            {(access.sources ?? [access.source]).map((source) => (
              <SourceBadge key={source} source={source} />
            ))}
          </div>
        </div>
        {course.is_active === false && (
          // P10-B12: satıştan kaldırılan kursa sahip olan erişmeye devam eder.
          <span className="inline-flex self-start items-center rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            Satıştan kaldırıldı
          </span>
        )}
        {course.short_description && (
          <p className="line-clamp-2 font-body-sm text-body-sm text-muted-foreground">
            {course.short_description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Fiyat: {formatPrice(course.effective_price) ?? "—"}</span>
          <span>
            {sectionsQuery.data
              ? `${sectionCount} bölüm · ${lessonCount} ders`
              : sectionsQuery.isError
                ? "İçerik bilgisi alınamadı"
                : "İçerik yükleniyor..."}
          </span>
          {access.expires_at && (
            <span>Erişim bitişi: {formatDateTr(access.expires_at)}</span>
          )}
        </div>
        <CourseProgressBar progress={progress} />
        <div className="mt-auto flex items-center justify-end gap-2 pt-2">
          <Button
            className="h-9 rounded-full"
            render={<Link href={continuePath} />}
            size="sm"
          >
            <PlayCircle aria-hidden="true" className="size-4" />
            {lastLessonId ? "Devam et" : "İzle"}
          </Button>
        </div>
      </div>
    </div>
  );
}
