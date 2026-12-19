"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  GraduationCap,
  Layers,
  LoaderCircle,
  Lock,
  MonitorPlay,
  PlayCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api";
import { loginPath } from "@/lib/auth";
import {
  courseAccessCourseId,
  formatLessonDuration,
  normalizeCourse,
  useCourseQuery,
  useCourseSectionsQuery,
  useLessonProgress,
  useLessonQuery,
  useLessonVideoQuery,
  useMyCoursesQuery,
} from "@/lib/courses";
import { CourseProgressBar } from "@/components/education/my-courses";

function parseLessonId(value) {
  if (value == null || value === "") return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function LessonVideoPlayer({ lessonTitle, video }) {
  if (!video) return null;

  if (video.iframeUrl) {
    return (
      <div className="relative w-full overflow-hidden rounded-2xl border border-border-delicate bg-black pt-[56.25%]">
        <iframe
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
          src={video.iframeUrl}
          title={lessonTitle}
        />
      </div>
    );
  }

  if (video.hlsUrl) {
    return (
      <div className="overflow-hidden rounded-2xl border border-border-delicate bg-black">
        <video className="aspect-video w-full" controls playsInline src={video.hlsUrl} />
      </div>
    );
  }

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-outline-variant bg-surface-container-low text-center">
      <MonitorPlay aria-hidden="true" className="size-8 text-muted-foreground" />
      <p className="font-title-sm text-title-sm font-medium">
        Video şu anda hazırlanıyor
      </p>
      <p className="max-w-sm font-body-sm text-body-sm text-muted-foreground">
        Ders videosu işleniyor. Kısa süre sonra tekrar deneyin.
      </p>
    </div>
  );
}

function SectionGroup({ section, activeLessonId, autoOpen, onSelectLesson }) {
  const containsActive = (section.lessons ?? []).some(
    (lesson) => lesson.id === activeLessonId
  );
  const [userOpen, setUserOpen] = useState(null);
  // Bölüm, kullanıcı ders değiştirdiğinde (liste / önceki-sonraki) aktif dersi
  // içeriyorsa kendiliğinden açılır; açılışta bölümler kapalı başlar.
  const open = userOpen ?? (autoOpen && containsActive);
  const panelId = `watch-section-${section.id}`;
  const completedCount = section.lessons.filter(
    (lesson) => lesson.completed === true
  ).length;
  const showCompleted = section.lessons.some(
    (lesson) => lesson.completed !== null
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-border-delicate bg-card">
      <button
        aria-controls={panelId}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
        onClick={() => setUserOpen(!open)}
        type="button"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blush-surface text-primary-container">
          <Layers aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-title-sm text-title-sm font-semibold">
            {section.title}
          </span>
          <span className="block font-label-sm text-label-sm text-muted-foreground">
            {section.lessonsCount} ders
            {showCompleted && section.lessonsCount > 0
              ? ` · ${completedCount} tamamlandı`
              : ""}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-90"
          )}
        />
      </button>
      {open && (
        <div
          className="flex flex-col gap-1.5 border-t border-border-delicate p-2.5"
          id={panelId}
        >
          {section.lessons.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted-foreground">
              Bu bölümde henüz ders yok
            </p>
          ) : (
            section.lessons.map((lesson) => {
              const active = activeLessonId === lesson.id;
              const duration = formatLessonDuration(lesson.duration);
              const completed = lesson.completed === true;
              return (
                <button
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors",
                    active
                      ? "bg-primary-container text-on-primary"
                      : "hover:bg-accent/40"
                  )}
                  key={lesson.id}
                  onClick={() => onSelectLesson(lesson)}
                  type="button"
                >
                  {completed ? (
                    <CircleCheck
                      aria-hidden="true"
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-on-primary" : "text-emerald-600"
                      )}
                    />
                  ) : (
                    <PlayCircle aria-hidden="true" className="size-4 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {lesson.title}
                      {completed && <span className="sr-only"> (tamamlandı)</span>}
                    </span>
                    {duration && (
                      <span
                        className={cn(
                          "block text-xs",
                          active ? "text-on-primary/80" : "text-muted-foreground"
                        )}
                      >
                        {duration}
                      </span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function CourseError({ error }) {
  const router = useRouter();
  const status = error instanceof ApiError ? error.status : null;

  useEffect(() => {
    if (status === 401) {
      toast.add({
        title: "Oturum süresi doldu",
        description: "Devam etmek için lütfen tekrar giriş yapın.",
        type: "info",
      });
      router.replace(loginPath());
    }
  }, [status, router]);

  if (status === 401) {
    return (
      <div className="flex justify-center py-16">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === 403) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-14 text-center">
        <Lock className="size-8 text-destructive" />
        <p className="font-title-md text-title-md font-medium">
          Bu eğitime erişiminiz yok.
        </p>
        <p className="max-w-md text-sm text-muted-foreground">
          Bu eğitimin içeriğini görüntülemek için aktif bir kaydınız bulunmuyor.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button render={<Link href="/dashboard/egitimlerim" />} variant="outline">
            Eğitimlerime Dön
          </Button>
          <Button render={<Link href="/egitimler" />}>Eğitimleri Keşfet</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
      <CircleAlert className="size-8 text-muted-foreground" />
      <p className="font-title-md text-title-md font-medium">
        Eğitim bulunamadı.
      </p>
      <p className="max-w-md text-sm text-muted-foreground">
        Aradığınız eğitim kaldırılmış veya adres hatalı olabilir.
      </p>
      <Button render={<Link href="/dashboard/egitimlerim" />} variant="outline">
        Eğitimlerime Dön
      </Button>
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex justify-center py-16">
        <LoaderCircle
          aria-label="Yükleniyor"
          className="size-6 animate-spin text-muted-foreground"
          role="status"
        />
      </div>
    </div>
  );
}

export function CourseWatch({ courseId }) {
  const searchParams = useSearchParams();
  const lessonParam = parseLessonId(searchParams.get("lesson"));
  const [followActive, setFollowActive] = useState(false);

  const courseQuery = useCourseQuery(courseId);
  const myCoursesQuery = useMyCoursesQuery();
  const myAccess =
    (myCoursesQuery.data ?? []).find(
      (access) => courseAccessCourseId(access) === Number(courseId)
    ) ?? null;

  // P10-B12: satıştan kaldırılan (pasif) kursun herkese açık detayı 404 döner;
  // kursa sahip kullanıcı için kurs bilgisi /my-courses satırından alınır.
  const fallbackCourse =
    courseQuery.isError && myAccess?.course
      ? normalizeCourse(myAccess.course)
      : null;
  const course = courseQuery.data ?? fallbackCourse;

  const sectionsQuery = useCourseSectionsQuery(courseId, {
    enabled: Boolean(course),
  });
  const sections = sectionsQuery.data ?? [];
  const lessons = sections.flatMap((section) => section.lessons ?? []);
  const progressSupported = lessons.some((lesson) => lesson.completed !== null);

  // P10-B02 / B08: seçili ders URL'de (?lesson=). Yoksa son izlenen ders,
  // o da yoksa ilk ders açılır.
  const hasLesson = (id) => id != null && lessons.some((lesson) => lesson.id === id);
  const lastLessonId = myAccess?.progress?.last_lesson_id ?? null;
  let activeLessonId = null;
  if (lessons.length > 0) {
    if (hasLesson(lessonParam)) activeLessonId = lessonParam;
    else if (!myCoursesQuery.isPending && hasLesson(Number(lastLessonId)))
      activeLessonId = Number(lastLessonId);
    else if (!myCoursesQuery.isPending || myCoursesQuery.isError)
      activeLessonId = lessons[0].id;
  } else if (sectionsQuery.isPending) {
    activeLessonId = lessonParam;
  }
  const activeIndex = lessons.findIndex((lesson) => lesson.id === activeLessonId);
  const activeLesson = activeIndex >= 0 ? lessons[activeIndex] : null;
  const previousLesson = activeIndex > 0 ? lessons[activeIndex - 1] : null;
  const nextLesson =
    activeIndex >= 0 && activeIndex < lessons.length - 1
      ? lessons[activeIndex + 1]
      : null;

  const lessonQuery = useLessonQuery(activeLessonId, {
    enabled: activeLessonId != null,
  });
  const lessonVideoQuery = useLessonVideoQuery(activeLessonId, {
    enabled: activeLessonId != null,
  });

  const { mutate: reportLastWatched } = useLessonProgress(courseId);
  const completeMutation = useLessonProgress(courseId);
  const reportedLessonRef = useRef(null);

  // P10-B08: açılan ders "son izlenen" olarak kaydedilir (bir kez).
  const lessonLoaded = lessonQuery.isSuccess;
  useEffect(() => {
    if (!progressSupported || !lessonLoaded || activeLessonId == null) return;
    if (reportedLessonRef.current === activeLessonId) return;
    reportedLessonRef.current = activeLessonId;
    reportLastWatched({ lessonId: activeLessonId });
  }, [activeLessonId, lessonLoaded, progressSupported, reportLastWatched]);

  const selectLesson = (lessonId) => {
    setFollowActive(true);
    const params = new URLSearchParams(searchParams.toString());
    params.set("lesson", String(lessonId));
    // Next.js yerel history API'sini useSearchParams ile eşitler (sunucu isteği yok).
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  const activeCompleted = activeLesson?.completed === true;
  const toggleCompleted = () => {
    if (!activeLesson) return;
    const nextValue = !activeCompleted;
    completeMutation.mutate(
      { lessonId: activeLesson.id, completed: nextValue },
      {
        onSuccess: () => {
          if (nextValue) {
            toast.add({
              title: "Ders tamamlandı olarak işaretlendi",
              description: nextLesson
                ? `Sıradaki ders açılıyor: ${nextLesson.title}`
                : "Bu eğitimin son dersini tamamladınız.",
              type: "success",
            });
            if (nextLesson) selectLesson(nextLesson.id);
          }
        },
        onError: (error) => {
          toast.add({
            title: "İlerleme kaydedilemedi",
            description:
              error instanceof ApiError
                ? error.message
                : "Bir sorun oluştu, lütfen tekrar deneyin.",
            type: "error",
          });
        },
      }
    );
  };

  const completedLessons = lessons.filter((lesson) => lesson.completed === true).length;
  const progress = progressSupported
    ? {
        completed_lessons: completedLessons,
        total_lessons: lessons.length,
        percent: lessons.length
          ? Math.round((completedLessons / lessons.length) * 100)
          : 0,
      }
    : (myAccess?.progress ?? null);

  if (courseQuery.isPending) return <LoadingBlock />;

  if (!course) {
    if (courseQuery.isError && myCoursesQuery.isPending) return <LoadingBlock />;
    return (
      <div className="w-full flex-1 px-4 py-6">
        <CourseError error={courseQuery.error} />
      </div>
    );
  }

  const lessonTitle = activeLesson?.title ?? lessonQuery.data?.title ?? null;
  const lessonDuration = lessonQuery.data?.duration ?? activeLesson?.duration ?? null;

  return (
    <div className="w-full min-w-0 flex-1 px-4 py-6">
      <div className="mb-4">
        <Link
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          href="/dashboard/egitimlerim"
        >
          ← Eğitimlerim
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words font-headline-md text-headline-md tracking-tight text-primary">
            {course.title}
          </h1>
          {course.is_active === false && (
            <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              Satıştan kaldırıldı
            </span>
          )}
        </div>
        {course.short_description && (
          <p className="mt-1 max-w-3xl font-body-md text-body-md text-muted-foreground">
            {course.short_description}
          </p>
        )}
        <CourseProgressBar className="mt-3 max-w-md" progress={progress} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <LessonVideoPlayer
            lessonTitle={lessonTitle ?? ""}
            video={lessonVideoQuery.data?.video}
          />
          <div className="rounded-2xl border border-border-delicate bg-card p-5">
            <div className="flex items-center gap-2">
              <BadgeCheck
                aria-hidden="true"
                className="size-4 shrink-0 text-primary-container"
              />
              <h2 className="min-w-0 break-words font-title-md text-title-md font-semibold">
                {lessonTitle ??
                  (sectionsQuery.isPending || myCoursesQuery.isPending
                    ? "Ders yükleniyor..."
                    : "Ders seçin")}
              </h2>
            </div>
            {lessonDuration != null && formatLessonDuration(lessonDuration) && (
              <p className="mt-1 text-xs text-muted-foreground">
                Süre: {formatLessonDuration(lessonDuration)}
              </p>
            )}
            {lessonQuery.data?.description && (
              <p className="mt-2 whitespace-pre-line font-body-md text-body-md text-muted-foreground">
                {lessonQuery.data.description}
              </p>
            )}
            {activeLessonId != null && lessonVideoQuery.isError && (
              <p className="mt-2 text-sm text-destructive">
                Video bilgileri yüklenemedi. Lütfen tekrar deneyin.
              </p>
            )}

            {activeLesson && (
              <div className="mt-4 flex flex-col gap-3 border-t border-border-delicate pt-4">
                {progressSupported && (
                  <Button
                    aria-pressed={activeCompleted}
                    className={cn(
                      "h-10 self-start rounded-full",
                      activeCompleted &&
                        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
                    )}
                    disabled={completeMutation.isPending}
                    onClick={toggleCompleted}
                    type="button"
                    variant="outline"
                  >
                    {completeMutation.isPending ? (
                      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    ) : activeCompleted ? (
                      <CircleCheck aria-hidden="true" className="size-4" />
                    ) : (
                      <Circle aria-hidden="true" className="size-4" />
                    )}
                    Dersi tamamladım
                  </Button>
                )}
                <nav
                  aria-label="Ders gezinmesi"
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <Button
                    className="h-9"
                    disabled={!previousLesson}
                    onClick={() => previousLesson && selectLesson(previousLesson.id)}
                    title={previousLesson?.title}
                    type="button"
                    variant="outline"
                  >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                    Önceki ders
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {activeIndex + 1} / {lessons.length}
                  </span>
                  <Button
                    className="h-9"
                    disabled={!nextLesson}
                    onClick={() => nextLesson && selectLesson(nextLesson.id)}
                    title={nextLesson?.title}
                    type="button"
                    variant="outline"
                  >
                    Sonraki ders
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Button>
                </nav>
              </div>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center gap-2 font-label-md text-label-md font-semibold uppercase tracking-[0.08em] text-secondary">
            <GraduationCap aria-hidden="true" className="size-4" />
            <span>Müfredat</span>
          </div>
          {sectionsQuery.isPending && (
            <div className="flex justify-center py-10">
              <LoaderCircle
                aria-label="Müfredat yükleniyor"
                className="size-5 animate-spin text-muted-foreground"
                role="status"
              />
            </div>
          )}
          {sectionsQuery.isError && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-8 text-center">
              <Lock aria-hidden="true" className="size-6 text-destructive" />
              <p className="text-sm font-medium">
                {sectionsQuery.error instanceof ApiError &&
                sectionsQuery.error.status === 403
                  ? "Bu eğitime erişiminiz yok."
                  : "Müfredat yüklenemedi."}
              </p>
              <Button
                render={<Link href="/dashboard/egitimlerim" />}
                size="sm"
                variant="outline"
              >
                Eğitimlerime Dön
              </Button>
            </div>
          )}
          {sectionsQuery.isSuccess && sections.length === 0 && (
            <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Bu eğitim için henüz yayınlanmış bir içerik yok.
            </p>
          )}
          {sections.length > 0 && (
            <div className="flex flex-col gap-3">
              {sections.map((section) => (
                <SectionGroup
                  activeLessonId={activeLessonId}
                  autoOpen={followActive}
                  key={section.id}
                  onSelectLesson={(lesson) => selectLesson(lesson.id)}
                  section={section}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
