"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import {
  dayLabel,
  useCreateWorkingHour,
  useUpdateWorkingHour,
  useWorkingHoursQuery,
} from "@/lib/working-hours";
import { WORKING_HOUR_TIME_ORDER_MESSAGE } from "@/lib/schedule-form";
import { AdminFormPage } from "@/components/admin/admin-form-page";
import { WeeklySlotForm } from "@/components/schedule/weekly-slot-form";

const LIST_PATH = "/dashboard/admin/calisma-saatleri";

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

export function WorkingHourCreatePage() {
  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Çalışma Saatleri"
      title="Yeni Çalışma Saati"
      description="Danışman için çalışma saati tanımlayın"
      cardTitle="Çalışma Saati Bilgileri"
    >
      <WorkingHourForm isEdit={false} item={null} />
    </AdminFormPage>
  );
}

export function WorkingHourEditPage({ id }) {
  const query = useWorkingHoursQuery();
  const item = (query.data ?? []).find((x) => String(x.id) === String(id));

  if (query.isPending) {
    return (
      <AdminFormPage
        backHref={LIST_PATH}
        backLabel="Çalışma Saatleri"
        title="Çalışma Saatini Düzenle"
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
        backLabel="Çalışma Saatleri"
        title="Çalışma Saatini Düzenle"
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
        backLabel="Çalışma Saatleri"
        title="Çalışma Saatini Düzenle"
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
      backLabel="Çalışma Saatleri"
      title="Çalışma Saatini Düzenle"
      description={`${item.consultantName} · ${dayLabel(item.day_of_week)} ${item.start_time}-${item.end_time}`}
      cardTitle="Çalışma Saati Bilgileri"
    >
      <WorkingHourForm key={item.id} isEdit item={item} />
    </AdminFormPage>
  );
}

function WorkingHourForm({ isEdit, item }) {
  const create = useCreateWorkingHour();
  const update = useUpdateWorkingHour();

  return (
    <WeeklySlotForm
      isEdit={isEdit}
      item={item}
      create={create}
      update={update}
      listPath={LIST_PATH}
      entityLabel="Çalışma saati"
      timeOrderMessage={WORKING_HOUR_TIME_ORDER_MESSAGE}
      withActive
      activeDescription="Çalışma saatinin aktif/pasif durumu"
    />
  );
}
