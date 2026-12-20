/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  GraduationCap,
  Layers,
  LoaderCircle,
  Lock,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { ServicesPageShell } from "@/components/marketing/services-page";
import { Button } from "@/components/ui/button";
import { ContractAcceptance } from "@/components/contract/contract-acceptance";
import { QuickAuthDialog } from "@/components/auth/quick-auth-dialog";
import { SiteConfirmModal } from "@/components/ui/site-modal";
import { cn } from "@/lib/utils";
import { formatPrice, formatDateTr } from "@/lib/format";
import { toast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { ROLES } from "@/lib/auth";
import { useAuth } from "@/lib/auth-hooks";
import { useCreateOrder } from "@/lib/orders";
import { useAddCartItem } from "@/lib/products";
import {
  courseAccessCourseId,
  formatLessonDuration as formatDuration,
  useCourseSectionsQuery,
  useMyCoursesQuery,
  usePublicCoursesQuery,
  usePublicCurriculumQuery,
} from "@/lib/courses";

// Eğitim: ön bilgilendirme, mesafeli satış ve eğitim sözleşmesi.
const COURSE_ITEM_TYPES = ["COURSE"];

const CARD_CTA_CLASS =
  "inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md font-semibold hover:bg-burgundy-light shadow-md transition-all";

function resolveCourseFromList(courses, param) {
  const value = String(param ?? "").toLowerCase();
  return (
    courses.find((course) => String(course.slug) === value) ??
    courses.find((course) => String(course.id) === value) ??
    null
  );
}

function LessonRow({ lesson, href }) {
  const duration = formatDuration(lesson.duration);
  const completed = lesson.completed === true;
  const content = (
    <>
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          completed
            ? "bg-emerald-500/10 text-emerald-600"
            : "bg-blush-surface text-primary-container"
        )}
      >
        {completed ? (
          <CircleCheck aria-hidden="true" className="size-4" />
        ) : href ? (
          <PlayCircle aria-hidden="true" className="size-4" />
        ) : (
          <Lock aria-hidden="true" className="size-3.5" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body-md text-body-md font-medium text-on-surface">
          {lesson.title}
        </span>
        {(duration || completed) && (
          <span className="block font-label-sm text-label-sm text-on-surface-variant">
            {[duration ? `Süre: ${duration}` : null, completed ? "Tamamlandı" : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </span>
    </>
  );

  // Kursa sahip kullanıcı dersi doğrudan oynatıcıda açar; diğerleri yalnız başlığı görür.
  if (href) {
    return (
      <Link
        className="flex w-full items-center gap-3 rounded-xl border border-border-delicate bg-canvas-pure px-3.5 py-2.5 text-left transition-colors hover:bg-surface-container-low"
        href={href}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="flex w-full items-center gap-3 rounded-xl border border-border-delicate bg-canvas-pure px-3.5 py-2.5 text-left">
      {content}
    </div>
  );
}

function SectionCard({ section, lessonHref }) {
  const [open, setOpen] = useState(false);
  const panelId = `curriculum-section-${section.id}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-border-delicate bg-canvas-pure">
      <button
        aria-controls={panelId}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-container-low"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blush-surface text-primary-container">
          <Layers aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-title-sm text-title-sm font-semibold text-primary">
            {section.title}
          </span>
          <span className="block font-label-sm text-label-sm text-on-surface-variant">
            {section.lessonsCount} ders
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className={cn("size-4 shrink-0 text-on-surface-variant transition-transform", open && "rotate-90")}
        />
      </button>
      {open && (
        <div className="flex flex-col gap-2 border-t border-border-delicate p-3" id={panelId}>
          {section.lessons.length === 0 ? (
            <p className="py-2 text-center font-label-sm text-label-sm text-on-surface-variant">
              Bu bölümde henüz ders yok
            </p>
          ) : (
            section.lessons.map((lesson) => (
              <LessonRow
                href={lessonHref ? lessonHref(lesson) : null}
                key={lesson.id}
                lesson={lesson}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

/**
 * P10-B05: müfredat başlıkları herkese açık. Ziyaretçi ve kursa sahip olmayan
 * müşteri aynı herkese açık müfredatı görür; kursa sahip kullanıcı erişimli
 * bölümler uç noktasını kullanır (tamamlandı işaretleriyle).
 */
function CurriculumPanel({ course, owned }) {
  const publicQuery = usePublicCurriculumQuery(course.id, { enabled: !owned });
  const ownerQuery = useCourseSectionsQuery(course.id, { enabled: owned });
  const query = owned ? ownerQuery : publicQuery;
  const sections = query.data ?? [];
  const error = query.error;

  // Herkese açık uç yoksa / erişilemiyorsa sonsuz çark yerine kilit mesajı.
  const locked =
    error instanceof ApiError &&
    (error.status === 401 || error.status === 403 || (!owned && error.status === 404));

  const lessonHref = owned
    ? (lesson) => `/dashboard/egitimlerim/${course.id}?lesson=${lesson.id}`
    : null;

  return (
    <div className="rounded-3xl border border-border-delicate bg-surface-container-low p-6 sm:p-8">
      <div className="mb-5 flex items-center gap-2 font-label-md text-label-md font-semibold uppercase tracking-[0.08em] text-secondary">
        <Layers aria-hidden="true" className="size-4" />
        <span>Eğitim İçeriği</span>
      </div>
      {query.isPending && query.fetchStatus !== "idle" && (
        <div className="flex justify-center py-10">
          <LoaderCircle
            aria-label="Müfredat yükleniyor"
            className="size-5 animate-spin text-muted-foreground"
            role="status"
          />
        </div>
      )}
      {locked && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-outline-variant bg-canvas-pure px-4 py-10 text-center">
          <Lock aria-hidden="true" className="size-7 text-accent-gold" />
          <p className="font-title-sm text-title-sm font-semibold text-primary">
            Müfredat kayıt sonrası açılır
          </p>
          <p className="max-w-md font-body-md text-body-md text-on-surface-variant">
            Bu eğitimin bölüm ve ders içeriklerini görmek için eğitime kayıt
            olmanız gerekiyor. Kaydolduğunuzda tüm içerikler hesabınıza açılır.
          </p>
        </div>
      )}
      {!locked && query.isError && (
        <div className="flex flex-col items-start gap-3">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Müfredat yüklenemedi. Lütfen tekrar deneyin.
          </p>
          <Button onClick={() => query.refetch()} size="sm" type="button" variant="outline">
            Tekrar Dene
          </Button>
        </div>
      )}
      {!locked && query.isSuccess && sections.length === 0 && (
        <p className="font-body-md text-body-md text-on-surface-variant">
          Bu eğitim için henüz yayınlanmış bir içerik yok.
        </p>
      )}
      {!locked && sections.length > 0 && (
        <>
          {!owned && (
            <p className="mb-3 font-body-sm text-body-sm text-on-surface-variant">
              Ders videoları kayıt sonrası açılır.
            </p>
          )}
          <div className="flex flex-col gap-3">
            {sections.map((section) => (
              <SectionCard key={section.id} lessonHref={lessonHref} section={section} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Cart / sipariş hatasından bekleyen sipariş kimliğini çıkarır (P10-B09). */
function pendingOrderIdFromError(error) {
  if (!(error instanceof ApiError)) return null;
  const raw =
    error.data?.pending_order_id ??
    error.errors?.pending_order_id ??
    error.data?.data?.pending_order_id ??
    null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(value);
  return Number.isFinite(id) && id > 0 ? id : null;
}

function customerOrderPath(orderId) {
  return `/dashboard/customer/siparislerim/${orderId}`;
}

function PurchasePanel({ course, ownership }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const createOrder = useCreateOrder();
  const addCartItem = useAddCartItem();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [contractAccepted, setContractAccepted] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(null);

  const hasAccess = ownership.owned;
  const accessPending = ownership.pending;
  const price = formatPrice(course.effective_price);
  const originalPrice = course.has_discount ? formatPrice(course.price) : null;
  const isCustomer = user?.role === ROLES.CUSTOMER;
  const watchPath = `/dashboard/egitimlerim/${course.id}`;

  const handleAddToCart = async () => {
    if (status === "loading") return;
    if (status === "authenticated" && !isCustomer) {
      toast.add({
        title: "Sepete eklenemez",
        description:
          "Sepete eklemek için müşteri hesabıyla giriş yapmalısınız.",
        type: "error",
      });
      return;
    }
    setAddingToCart(true);
    setPendingOrder(null);
    try {
      await addCartItem.mutateAsync({
        item_type: "COURSE",
        item_id: course.id,
        quantity: 1,
        _snapshot: {
          unitPrice: Number(course.effective_price ?? 0),
          item: {
            id: course.id,
            title: course.title,
            slug: course.slug,
          },
        },
      });
      toast.add({
        title: "Sepete eklendi",
        description: `${course.title} sepetinize eklendi.`,
        type: "success",
      });
    } catch (error) {
      // P10-B09: aynı kurs için bekleyen sipariş varsa sepete eklenmez;
      // kullanıcı mevcut siparişe yönlendirilir.
      const pendingOrderId = pendingOrderIdFromError(error);
      if (pendingOrderId) {
        const message =
          error?.message || "Bu kurs için bekleyen bir siparişiniz var.";
        setPendingOrder({ id: pendingOrderId, message });
        toast.add({
          title: "Bekleyen siparişiniz var",
          description: message,
          type: "info",
          actionProps: {
            children: "Siparişe Git",
            onClick: () => router.push(customerOrderPath(pendingOrderId)),
          },
        });
        return;
      }
      toast.add({
        title: "Sepete eklenemedi",
        description:
          error?.message ?? "Bir sorun oluştu, lütfen tekrar deneyin.",
        type: "error",
      });
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyClick = () => {
    // Misafir: giriş/kayıt sayfada açılan pencerede yapılır, ardından
    // kayıt onayı kaldığı yerden açılır (randevu sihirbazındaki gibi).
    if (status === "unauthenticated") {
      setAuthOpen(true);
      return;
    }
    if (!isCustomer) {
      toast.add({
        title: "Kayıt yapılamaz",
        description: "Eğitime kayıt yalnızca müşteri hesaplarıyla yapılabilir.",
        type: "error",
      });
      return;
    }
    setDialogOpen(true);
  };

  const handleConfirmPurchase = async () => {
    let order;
    try {
      order = await createOrder.mutateAsync({
        items: [{ item_type: "COURSE", item_id: course.id }],
        contract_accepted: true,
      });
    } catch (error) {
      const pendingOrderId = pendingOrderIdFromError(error);
      if (pendingOrderId) {
        setDialogOpen(false);
        toast.add({
          title: "Bekleyen siparişiniz var",
          description: "Bu kurs için bekleyen siparişiniz açıldı.",
          type: "info",
        });
        router.push(`/odeme/${pendingOrderId}`);
        return;
      }
      toast.add({
        title: "Kayıt oluşturulamadı",
        description: error?.message ?? "Bir sorun oluştu, lütfen tekrar deneyin.",
        type: "error",
      });
      return;
    }
    setDialogOpen(false);
    // P10-B09: aynı kurs için bekleyen sipariş varsa backend onu döndürür.
    toast.add(
      order.reused
        ? {
            title: "Bekleyen siparişiniz var",
            description: "Bu kurs için bekleyen siparişiniz açıldı.",
            type: "info",
          }
        : {
            title: "Kayıt oluşturuldu",
            description: "Güvenli ödeme ekranına yönlendiriliyorsunuz.",
            type: "info",
          }
    );
    try {
      router.push(`/odeme/${order.id}`);
    } catch (error) {
      console.error("Ödeme sayfasına yönlendirilemedi", error);
    }
  };

  return (
    <div className="rounded-3xl border border-border-delicate bg-canvas-pure p-6 shadow-[0_12px_32px_-4px_rgba(92,29,36,0.06)]">
      <div className="flex flex-col gap-1">
        <span className="font-label-sm text-label-sm font-semibold uppercase tracking-wider text-secondary">
          Eğitim Bedeli
        </span>
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-headline-lg text-headline-lg font-bold text-primary">
            {price}
          </span>
          {originalPrice && (
            <span className="font-body-md text-body-md text-outline line-through">
              {originalPrice}
            </span>
          )}
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-2.5 font-body-sm text-body-sm text-on-surface-variant">
        <li className="flex items-center gap-2">
          <BadgeCheck aria-hidden="true" className="size-4 shrink-0 text-primary-container" />
          Tüm bölüm ve derslere kayıt sonrası erişim
        </li>
        <li className="flex items-center gap-2">
          <PlayCircle aria-hidden="true" className="size-4 shrink-0 text-primary-container" />
          Web ve mobil üzerinden 7/24 izleme
        </li>
        <li className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-primary-container" />
          PayTR altyapısı ile güvenli ödeme
        </li>
      </ul>
      {hasAccess ? (
        // P10-B03: kursa sahip kullanıcı tekrar kayıt / sepet düğmesi görmez.
        <div className="mt-5 flex flex-col gap-3">
          <div
            className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3"
            role="status"
          >
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <p className="font-title-sm text-title-sm font-semibold text-primary">
                Zaten kayıtlısınız
              </p>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Bu eğitim hesabınıza tanımlı. Kaldığınız yerden izlemeye devam edebilirsiniz.
              </p>
            </div>
          </div>
          <Link className={cn(CARD_CTA_CLASS, "h-12 w-full rounded-full text-base")} href={watchPath}>
            <PlayCircle aria-hidden="true" className="size-4" />
            Eğitime Git
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-5">
            <ContractAcceptance
              itemTypes={COURSE_ITEM_TYPES}
              onCheckedChange={setContractAccepted}
            />
          </div>
          <Button
            className="mt-5 h-12 w-full rounded-full text-base"
            disabled={
              status === "loading" ||
              accessPending ||
              createOrder.isPending ||
              !contractAccepted
            }
            onClick={handleBuyClick}
            type="button"
          >
            {createOrder.isPending ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Sparkles aria-hidden="true" className="size-4" />
            )}
            {createOrder.isPending ? "Yönlendiriliyorsunuz..." : "Eğitime Hemen Kaydol"}
          </Button>
          <Button
            className="mt-3 h-12 w-full rounded-full text-base"
            variant="outline"
            disabled={status === "loading" || accessPending || addingToCart}
            onClick={handleAddToCart}
            type="button"
          >
            {addingToCart ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ShoppingBag aria-hidden="true" className="size-4" />
            )}
            {addingToCart ? "Sepete ekleniyor..." : "Sepete Ekle"}
          </Button>
          {pendingOrder && (
            <div
              className="mt-3 flex flex-col gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 px-4 py-3"
              role="status"
            >
              <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
                {pendingOrder.message}
              </p>
              <Button
                className="self-start"
                render={<Link href={customerOrderPath(pendingOrder.id)} />}
                size="sm"
                variant="outline"
              >
                Bekleyen Siparişe Git
              </Button>
            </div>
          )}
        </>
      )}
      {!hasAccess && (
        <p className="mt-3 text-center font-label-sm text-label-sm text-on-surface-variant">
          Kayıt sonrası içerikler anında hesabınıza tanımlanır.
        </p>
      )}

      <QuickAuthDialog
        description="Eğitime kaydolmak için telefon numaranızla giriş yapın ya da hemen üye olun; kaydınız kaldığınız yerden devam eder."
        onAuthenticated={(authUser) => {
          if (authUser?.role !== ROLES.CUSTOMER) {
            toast.add({
              title: "Kayıt yapılamaz",
              description:
                "Eğitime kayıt yalnızca müşteri hesaplarıyla yapılabilir.",
              type: "error",
            });
            return;
          }
          setDialogOpen(true);
        }}
        onOpenChange={setAuthOpen}
        open={authOpen}
        purpose="eğitim kaydınıza"
      />

      <SiteConfirmModal
        confirmDisabled={!contractAccepted}
        confirmLabel="Ödemeye Geç"
        description={`"${course.title}" eğitimi için ${price} tutarında sipariş oluşturulacak ve güvenli ödeme ekranına yönlendirileceksiniz.`}
        icon={GraduationCap}
        onConfirm={handleConfirmPurchase}
        onOpenChange={setDialogOpen}
        open={dialogOpen}
        pending={createOrder.isPending}
        pendingLabel="Yönlendiriliyorsunuz..."
        title="Eğitime kaydol"
      />
    </div>
  );
}

/**
 * P10-B03: kursa sahiplik. Önce yanıttaki `has_access` (varsa true), yoksa
 * oturum açmış müşteri için /my-courses listesine bakılır.
 */
function useCourseOwnership(course) {
  const { status, user } = useAuth();
  const isCustomer = status === "authenticated" && user?.role === ROLES.CUSTOMER;
  const flagged = course?.has_access === true;
  const myCoursesQuery = useMyCoursesQuery({ enabled: isCustomer && !flagged });
  const access =
    (myCoursesQuery.data ?? []).find(
      (item) => courseAccessCourseId(item) === Number(course?.id)
    ) ?? null;
  return {
    owned: flagged || Boolean(access),
    pending:
      status === "loading" ||
      (isCustomer && !flagged && myCoursesQuery.isPending),
    access,
  };
}

const FAQS = [
  {
    question: "Eğitime nasıl erişim sağlayabilirim?",
    answer:
      "Kayıt ve ödeme işleminiz tamamlandıktan sonra eğitimin tüm bölümleri ve dersleri hesabınıza tanımlanır. Danışan panelinizdeki \"Eğitimlerim\" sayfasından dilediğiniz zaman izleyebilirsiniz.",
  },
  {
    question: "Videoları kaç kez izleyebilir ve ne kadar süre erişebilirim?",
    answer:
      "Eğitim videolarına web ve mobil üzerinden sınırsız kez erişebilirsiniz. Erişim süresi eğitimin tanımına göre değişir; süreli erişimlerde bitiş tarihi Eğitimlerim sayfanızda görünür.",
  },
  {
    question: "Ödemelerim güvenli mi?",
    answer:
      "Ödemeleriniz PayTR altyapısı ile 256-Bit SSL şifreleme alınır; kart bilgileri sistemimizde saklanmaz.",
  },
  {
    question: "Eğitim içeriğine erişimim yoksa ne yapmalıyım?",
    answer:
      "Kaydınıza rağmen içeriğe erişemiyorsanız WhatsApp destek hattımızdan bize ulaşabilirsiniz; kaydınız kısa sürede kontrol edilip etkinleştirilir.",
  },
];

function FaqItem({ question, answer }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl border border-border-delicate bg-canvas-pure">
      <button
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="font-title-sm text-title-sm font-medium text-primary">
          {question}
        </span>
        <ChevronRight
          className={cn("size-4 shrink-0 text-on-surface-variant transition-transform", open && "rotate-90")}
        />
      </button>
      {open && (
        <p className="border-t border-border-delicate px-5 py-4 font-body-md text-body-md text-on-surface-variant">
          {answer}
        </p>
      )}
    </div>
  );
}

export function EducationCourseDetail({ slug, initialCourses = [] }) {
  const listQuery = usePublicCoursesQuery({
    initialData: initialCourses.length > 0 ? initialCourses : undefined,
  });
  const courses = listQuery.data ?? [];
  const course = resolveCourseFromList(courses, slug);
  const ownership = useCourseOwnership(course);

  return (
    <ServicesPageShell>
      {listQuery.isPending && (
        <div className="mx-auto w-full max-w-[1320px] px-4 py-20 sm:px-6">
          <div className="flex justify-center">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        </div>
      )}

      {listQuery.isSuccess && !course && (
        <div className="mx-auto w-full max-w-2xl px-4 py-20 sm:px-6">
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-border-delicate bg-canvas-pure px-4 py-16 text-center">
            <GraduationCap className="size-8 text-accent-gold" />
            <p className="font-title-md text-title-md font-semibold text-primary">
              Eğitim bulunamadı
            </p>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Aradığınız eğitim mevcut değil veya kayıta kapatılmış olabilir.
            </p>
            <Link className={cn(CARD_CTA_CLASS, "mt-2")} href="/egitimler">
              Tüm Eğitimleri Görüntüle
            </Link>
          </div>
        </div>
      )}

      {course && (
        <>
          <section className="w-full relative overflow-hidden py-10 lg:py-14 bg-gradient-to-b from-canvas-pure via-blush-surface/30 to-canvas-cream">
            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 relative z-10">
              <nav className="flex flex-wrap items-center gap-2 font-label-md text-label-md text-on-surface-variant mb-8">
                <Link className="transition-colors hover:text-primary-container" href="/">
                  Anasayfa
                </Link>
                <ChevronRight className="size-3.5 text-outline-variant" />
                <Link className="transition-colors hover:text-primary-container" href="/egitimler">
                  Eğitimler
                </Link>
                <ChevronRight className="size-3.5 text-outline-variant" />
                <span className="max-w-xs truncate font-semibold text-primary-container">
                  {course.title}
                </span>
              </nav>
              <div className="max-w-3xl">
                <h1 className="mb-4 font-headline-lg text-headline-lg font-medium tracking-tight text-primary">
                  {course.title}
                </h1>
                <p className="font-body-lg text-body-lg leading-relaxed text-on-surface-variant">
                  {course.short_description ||
                    course.seo_description ||
                    "Dönüşüm yolculuğunuz için özel olarak tasarlanmış akademi programı."}
                </p>
              </div>
            </div>
          </section>

          <div className="mx-auto w-full max-w-[1320px] px-4 pb-20 sm:px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
              <div className="flex flex-col gap-8 lg:col-span-2">
                {course.image && (
                  <div className="overflow-hidden rounded-3xl border border-border-delicate">
                    <img
                      alt={course.title}
                      className="max-h-96 w-full object-cover"
                      loading="lazy"
                      src={course.image}
                    />
                  </div>
                )}

                <CurriculumPanel course={course} owned={ownership.owned} />

                {(course.description || course.content) && (
                  <div className="rounded-3xl border border-border-delicate bg-canvas-pure p-6 sm:p-8">
                    <div className="mb-4 flex items-center gap-2 font-label-md text-label-md font-semibold uppercase tracking-[0.08em] text-secondary">
                      <GraduationCap className="size-4" />
                      <span>Eğitim Hakkında</span>
                    </div>
                    <div
                      className="prose prose-sm max-w-none font-body-md text-body-md text-on-surface-variant [&_h2]:text-primary [&_strong]:text-primary"
                      dangerouslySetInnerHTML={{
                        __html: course.description || course.content || "",
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-1">
                <div className="flex flex-col gap-4 lg:sticky lg:top-32">
                  <div className="flex items-center gap-2 rounded-2xl border border-border-delicate bg-canvas-pure px-4 py-3 font-body-sm text-body-sm text-on-surface-variant">
                    <CalendarCheck className="size-4 shrink-0 text-primary-container" />
                    <span>
                      {course.created_at
                        ? `Yayın tarihi: ${formatDateTr(course.created_at)}`
                        : "Her an erişilebilir online eğitim"}
                    </span>
                  </div>
                  <PurchasePanel course={course} ownership={ownership} />
                </div>
              </div>
            </div>

            {/*<section className="mt-16">*/}
            {/*  <div className="mx-auto max-w-3xl text-center">*/}
            {/*    <p className="font-label-md text-label-md font-semibold uppercase tracking-[0.08em] text-secondary">*/}
            {/*      Merak Edilenler*/}
            {/*    </p>*/}
            {/*    <h2 className="mt-2 font-headline-md text-headline-md font-semibold text-primary">*/}
            {/*      Sıkça Sorulan Sorular*/}
            {/*    </h2>*/}
            {/*  </div>*/}
            {/*  <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-3">*/}
            {/*    {FAQS.map((faq) => (*/}
            {/*      <FaqItem answer={faq.answer} key={faq.question} question={faq.question} />*/}
            {/*    ))}*/}
            {/*  </div>*/}
            {/*</section>*/}
          </div>
        </>
      )}
    </ServicesPageShell>
  );
}
