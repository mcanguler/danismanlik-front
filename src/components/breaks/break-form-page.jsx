"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import {
  dayLabel,
  useBreaksQuery,
  useCreateBreak,
  useUpdateBreak,
} from "@/lib/breaks";
import { BREAK_HELP_TEXT, TIME_ORDER_MESSAGE } from "@/lib/schedule-form";
import { AdminFormPage } from "@/components/admin/admin-form-page";
import { WeeklySlotForm } from "@/components/schedule/weekly-slot-form";

const LIST_PATH = "/dashboard/admin/molalar";

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

export function BreakCreatePage() {
  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Molalar"
      title="Yeni Mola"
      description="Danışman için haftalık tekrarlanan mola tanımlayın"
      cardTitle="Mola Bilgileri"
    >
      <BreakForm isEdit={false} item={null} />
    </AdminFormPage>
  );
}

export function BreakEditPage({ id }) {
  const query = useBreaksQuery();
  const item = (query.data ?? []).find((x) => String(x.id) === String(id));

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
      description={`${item.consultantName} · ${dayLabel(item.day_of_week)} ${item.start_time}-${item.end_time}`}
      cardTitle="Mola Bilgileri"
    >
      <BreakForm key={item.id} isEdit item={item} />
    </AdminFormPage>
  );
}

function BreakForm({ isEdit, item }) {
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
    />
  );
}
