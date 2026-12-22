"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CircleAlert, Info, LoaderCircle, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { useMyConsultant } from "@/lib/consultant-scope";
import {
  useConsultantServicesQuery,
  useUpdateConsultantService,
} from "@/lib/consultant-services";
import { AdminFormPage } from "@/components/admin/admin-form-page";

const LIST_PATH = "/dashboard/consultant/hizmetlerim";

// P05-B03: Fiyat, süre, mola ve hizmet ekleme/kaldırma yalnız yöneticide.
// Danışman yalnız kendi hizmet atamasını aktif/pasif yapabilir.
const ADMIN_ONLY_NOTICE =
  "Fiyat ve süre yönetici tarafından belirlenir. Değişiklik için yöneticinizle iletişime geçin.";

const consultantServiceSchema = z.object({
  is_active: z.boolean(),
});

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

function formatPrice(price) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
  }).format(Number(price ?? 0));
}

function AdminOnlyNotice({ className = "" }) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground ${className}`}
      data-testid="hizmet-yonetici-notu"
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>{ADMIN_ONLY_NOTICE}</p>
    </div>
  );
}

function NoConsultantNotice() {
  return (
    <div className="w-full flex-1 px-4 py-6">
      <h1 className="text-xl font-semibold tracking-tight">Hizmetlerim</h1>
      <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
        <CircleAlert className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">Danışman profiliniz bulunamadı</p>
        <p className="text-sm text-muted-foreground">
          Hizmetlerinizi yönetebilmeniz için hesabınızın bir danışman profiliyle
          ilişkilendirilmesi gerekiyor. Lütfen yöneticinizle iletişime geçin.
        </p>
      </div>
    </div>
  );
}

export function ConsultantServicesManager() {
  const { consultantId, hasConsultant } = useMyConsultant();
  const router = useRouter();

  const query = useConsultantServicesQuery(
    { consultant_id: consultantId ?? "" },
    { enabled: hasConsultant }
  );
  const services = (query.data ?? []).filter(
    (item) => String(item.consultant_id) === String(consultantId)
  );

  if (!hasConsultant) return <NoConsultantNotice />;

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Hizmetlerim
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {services.length} hizmet · yalnızca kendi hizmetleriniz
          </p>
        </div>
      </div>

      <AdminOnlyNotice className="mt-4" />

      <div className="mt-4">
        {query.isPending && (
          <div className="flex justify-center py-16">
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {query.isError && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
            <CircleAlert className="size-6 text-destructive" />
            <p className="text-sm text-muted-foreground">
              {getErrorMessage(query.error)}
            </p>
            <Button variant="outline" onClick={() => query.refetch()}>
              Tekrar Dene
            </Button>
          </div>
        )}

        {query.isSuccess && services.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <p className="text-sm font-medium">Henüz hizmetiniz yok</p>
            <p className="text-sm text-muted-foreground">
              Size atanmış bir hizmet bulunmuyor. Hizmet ataması için
              yöneticinizle iletişime geçin.
            </p>
          </div>
        )}

        {query.isSuccess && services.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Hizmet</TableHead>
                    <TableHead>Fiyat</TableHead>
                    <TableHead>Süre</TableHead>
                    <TableHead>Mola</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead className="pr-4 text-right">İşlemler</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="pl-4 font-medium">
                        {item.serviceName}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatPrice(item.price)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.duration} dk
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.break_duration} dk
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={item.is_active} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              router.push(`${LIST_PATH}/${item.id}`)
                            }
                            aria-label={`${item.serviceName} hizmetinin durumunu düzenle`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-col gap-3 md:hidden">
              {services.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate font-medium">
                      {item.serviceName}
                    </p>
                    <StatusBadge active={item.is_active} />
                  </div>
                  <div className="mt-2 flex flex-col gap-0.5 text-xs text-muted-foreground">
                    <p>Fiyat: {formatPrice(item.price)}</p>
                    <p>
                      Süre: {item.duration} dk · Mola: {item.break_duration} dk
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1"
                      onClick={() => router.push(`${LIST_PATH}/${item.id}`)}
                    >
                      <Pencil className="size-3.5" />
                      Durumu Düzenle
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ReadOnlyField({ label, value, testId }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <span
        className="flex h-8 items-center rounded-lg border border-input bg-muted/40 px-2.5 text-sm text-muted-foreground"
        data-testid={testId}
      >
        {value}
      </span>
    </div>
  );
}

function ConsultantServiceForm({ item }) {
  const router = useRouter();
  const update = useUpdateConsultantService();

  const form = useForm({
    resolver: zodResolver(consultantServiceSchema),
    defaultValues: { is_active: Boolean(item?.is_active) },
  });

  const handleError = (error) => {
    if (error instanceof ApiError) {
      const fieldError = error.errors?.is_active;
      if (fieldError) {
        form.setError("is_active", {
          message: Array.isArray(fieldError) ? fieldError[0] : fieldError,
        });
      }
      form.setError("root", { message: error.message });
    } else {
      form.setError("root", { message: getErrorMessage(error) });
    }
  };

  const onSubmit = form.handleSubmit((values) => {
    // Yalnız aktiflik gönderilir; fiyat/süre/mola alanlarını backend
    // danışmana kapatır (422).
    update.mutate(
      { id: item.id, payload: { is_active: values.is_active } },
      {
        onSuccess: () => {
          toast.add({ title: "Hizmet güncellendi", type: "success" });
          router.push(LIST_PATH);
        },
        onError: handleError,
      }
    );
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <AdminOnlyNotice />
      <ReadOnlyField
        label="Hizmet"
        testId="hizmet-adi"
        value={item.serviceName ?? "—"}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <ReadOnlyField
          label="Fiyat"
          testId="hizmet-fiyat"
          value={formatPrice(item.price)}
        />
        <ReadOnlyField
          label="Süre"
          testId="hizmet-sure"
          value={`${item.duration ?? "—"} dk`}
        />
        <ReadOnlyField
          label="Mola Süresi"
          testId="hizmet-mola"
          value={`${item.break_duration ?? 0} dk`}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="is_active">Aktif</Label>
          <p className="text-xs text-muted-foreground">
            Hizmetin randevuya açık/kapalı durumu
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
        <Button type="submit" disabled={update.isPending} className="h-10">
          {update.isPending && (
            <LoaderCircle className="size-4 animate-spin" />
          )}
          {update.isPending ? "Kaydediliyor..." : "Kaydet"}
        </Button>
      </div>
    </form>
  );
}

export function ConsultantServiceCreatePage() {
  const { hasConsultant } = useMyConsultant();

  if (!hasConsultant) return <NoConsultantNotice />;

  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Hizmetlerim"
      title="Yeni Hizmet"
      cardTitle="Hizmet Ekleme"
    >
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <p className="text-sm font-medium">
          Hizmet ekleme yalnızca yönetici tarafından yapılabilir.
        </p>
        <p className="text-sm text-muted-foreground">
          Yeni bir hizmet sunmak istiyorsanız yöneticinizle iletişime geçin.
        </p>
        <Link
          className="text-sm text-muted-foreground hover:text-foreground"
          href={LIST_PATH}
        >
          ← Hizmetlerime Dön
        </Link>
      </div>
    </AdminFormPage>
  );
}

export function ConsultantServiceEditPage({ id }) {
  const { consultantId, hasConsultant } = useMyConsultant();
  const query = useConsultantServicesQuery(
    { consultant_id: consultantId ?? "" },
    { enabled: hasConsultant }
  );
  const items = (query.data ?? []).filter(
    (item) => String(item.consultant_id) === String(consultantId)
  );
  const item = items.find((x) => String(x.id) === String(id));

  if (!hasConsultant) return <NoConsultantNotice />;

  if (query.isPending) {
    return (
      <AdminFormPage
        backHref={LIST_PATH}
        backLabel="Hizmetlerim"
        title="Hizmeti Düzenle"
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
        backLabel="Hizmetlerim"
        title="Hizmeti Düzenle"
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
        backLabel="Hizmetlerim"
        title="Hizmeti Düzenle"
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
      backLabel="Hizmetlerim"
      title="Hizmeti Düzenle"
      description={item.serviceName}
      cardTitle="Hizmet Bilgileri"
    >
      <ConsultantServiceForm key={item.id} item={item} />
    </AdminFormPage>
  );
}
