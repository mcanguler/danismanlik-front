"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CircleAlert,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ApiError } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { useMyConsultant } from "@/lib/consultant-scope";
import {
  dayLabel,
  useBreaksQuery,
  useCreateBreak,
  useDeleteBreak,
  useUpdateBreak,
} from "@/lib/breaks";
import {
  BREAK_HELP_TEXT,
  compareByDayAndTime,
  TIME_ORDER_MESSAGE,
} from "@/lib/schedule-form";
import { AdminFormPage } from "@/components/admin/admin-form-page";
import { ScheduleHelpText } from "@/components/schedule/schedule-fields";
import { WeeklySlotForm } from "@/components/schedule/weekly-slot-form";

const LIST_PATH = "/dashboard/consultant/molalar";

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

function NoConsultantNotice() {
  return (
    <div className="w-full flex-1 px-4 py-6">
      <h1 className="text-xl font-semibold tracking-tight">Molalar</h1>
      <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
        <CircleAlert className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">Danışman profiliniz bulunamadı</p>
        <p className="text-sm text-muted-foreground">
          Molalarınızı yönetebilmeniz için hesabınızın bir danışman profiliyle
          ilişkilendirilmesi gerekiyor. Lütfen yöneticinizle iletişime geçin.
        </p>
      </div>
    </div>
  );
}

export function ConsultantBreaksManager() {
  const { consultantId, hasConsultant } = useMyConsultant();
  const router = useRouter();
  const [deleting, setDeleting] = useState(null);
  const deleteMutation = useDeleteBreak();

  const query = useBreaksQuery(
    { consultant_id: consultantId ?? "" },
    { enabled: hasConsultant }
  );
  const breaks = (query.data ?? [])
    .filter((item) => String(item.consultant_id) === String(consultantId))
    .sort(compareByDayAndTime);

  if (!hasConsultant) return <NoConsultantNotice />;

  const handleDelete = () => {
    if (!deleting) return;
    deleteMutation.mutate(deleting.id, {
      onSuccess: () => {
        toast.add({ title: "Mola silindi", type: "success" });
        setDeleting(null);
      },
      onError: (error) => {
        toast.add({
          title: "Silme başarısız",
          description: getErrorMessage(error),
          type: "error",
        });
        setDeleting(null);
      },
    });
  };

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Molalar</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {breaks.length} mola · yalnızca kendi molalarınız
          </p>
        </div>
        <Button
          size="lg"
          className="h-10"
          onClick={() => router.push(`${LIST_PATH}/yeni`)}
        >
          <Plus className="size-4" />
          Yeni Mola
        </Button>
      </div>

      <ScheduleHelpText className="mt-3">{BREAK_HELP_TEXT}</ScheduleHelpText>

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

        {query.isSuccess && breaks.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <p className="text-sm font-medium">Henüz mola kaydınız yok</p>
            <p className="text-sm text-muted-foreground">
              İlk molanızı ekleyerek başlayın
            </p>
            <Button
              variant="outline"
              onClick={() => router.push(`${LIST_PATH}/yeni`)}
            >
              <Plus className="size-4" />
              Yeni Mola
            </Button>
          </div>
        )}

        {query.isSuccess && breaks.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Gün</TableHead>
                    <TableHead>Başlangıç</TableHead>
                    <TableHead>Bitiş</TableHead>
                    <TableHead className="pr-4 text-right">İşlemler</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {breaks.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="pl-4 font-medium">
                        {dayLabel(item.day_of_week)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.start_time}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.end_time}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              router.push(`${LIST_PATH}/${item.id}`)
                            }
                            aria-label={`${dayLabel(item.day_of_week)} molayı düzenle`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(item)}
                            aria-label={`${dayLabel(item.day_of_week)} molayı sil`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex flex-col gap-3 md:hidden">
              {breaks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border bg-card p-4"
                >
                  <p className="truncate font-medium">
                    {dayLabel(item.day_of_week)}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.start_time} - {item.end_time}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1"
                      onClick={() => router.push(`${LIST_PATH}/${item.id}`)}
                    >
                      <Pencil className="size-3.5" />
                      Düzenle
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1 text-destructive hover:text-destructive"
                      onClick={() => setDeleting(item)}
                    >
                      <Trash2 className="size-3.5" />
                      Sil
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Molayı sil</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{dayLabel(deleting?.day_of_week)}{" "}
              {deleting?.start_time ?? ""}-{deleting?.end_time ?? ""}
              &quot; kaydı silinecek. Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-10">Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="h-10"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {deleteMutation.isPending ? "Siliniyor..." : "Sil"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ConsultantBreakForm({ isEdit, item }) {
  const { user, consultantId } = useMyConsultant();
  const create = useCreateBreak();
  const update = useUpdateBreak();

  return (
    <WeeklySlotForm
      isEdit={isEdit}
      item={item}
      create={create}
      update={update}
      listPath={LIST_PATH}
      entityLabel="Mola"
      timeOrderMessage={TIME_ORDER_MESSAGE}
      helpText={BREAK_HELP_TEXT}
      fixedConsultantId={consultantId}
      fixedConsultantLabel={`${user?.name ?? user?.first_name ?? "Kendi hesabınız"} (kendi kayıtlarınız)`}
    />
  );
}

export function ConsultantBreakCreatePage() {
  const { hasConsultant } = useMyConsultant();

  if (!hasConsultant) return <NoConsultantNotice />;

  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Molalar"
      title="Yeni Mola"
      description="Kendi mola saatinizi tanımlayın"
      cardTitle="Mola Bilgileri"
    >
      <ConsultantBreakForm isEdit={false} item={null} />
    </AdminFormPage>
  );
}

export function ConsultantBreakEditPage({ id }) {
  const { consultantId, hasConsultant } = useMyConsultant();
  const query = useBreaksQuery(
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
        backLabel="Molalar"
        title="Molayı Düzenle"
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
        backLabel="Molalar"
        title="Molayı Düzenle"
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
        backLabel="Molalar"
        title="Molayı Düzenle"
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
      backLabel="Molalar"
      title="Molayı Düzenle"
      description={`${dayLabel(item.day_of_week)} ${item.start_time}-${item.end_time}`}
      cardTitle="Mola Bilgileri"
    >
      <ConsultantBreakForm key={item.id} isEdit item={item} />
    </AdminFormPage>
  );
}
