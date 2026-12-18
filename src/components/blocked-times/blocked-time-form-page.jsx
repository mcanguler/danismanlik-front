"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import {
  useBlockedTimesQuery,
  useCreateBlockedTime,
  useUpdateBlockedTime,
} from "@/lib/blocked-times";
import { AdminFormPage } from "@/components/admin/admin-form-page";
import { BlockedTimeForm } from "@/components/schedule/blocked-time-form";

const LIST_PATH = "/dashboard/admin/bloklu-zamanlar";

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

export function BlockedTimeCreatePage() {
  return (
    <AdminFormPage
      backHref={LIST_PATH}
      backLabel="Kapalı Zamanlar"
      title="Yeni Kapalı Zaman"
      description="Danışman için müsait olmayan zaman aralığı tanımlayın"
      cardTitle="Kapalı Zaman Bilgileri"
    >
      <AdminBlockedTimeForm isEdit={false} item={null} />
    </AdminFormPage>
  );
}

export function BlockedTimeEditPage({ id }) {
  const query = useBlockedTimesQuery();
  const item = (query.data ?? []).find((x) => String(x.id) === String(id));

  if (query.isPending) {
    return (
      <AdminFormPage
        backHref={LIST_PATH}
        backLabel="Kapalı Zamanlar"
        title="Kapalı Zamanı Düzenle"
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
        backLabel="Kapalı Zamanlar"
        title="Kapalı Zamanı Düzenle"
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
        backLabel="Kapalı Zamanlar"
        title="Kapalı Zamanı Düzenle"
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
      backLabel="Kapalı Zamanlar"
      title="Kapalı Zamanı Düzenle"
      description={`${item.consultantName} · ${item.startAtLabel} - ${item.endAtLabel}`}
      cardTitle="Kapalı Zaman Bilgileri"
    >
      <AdminBlockedTimeForm key={item.id} isEdit item={item} />
    </AdminFormPage>
  );
}

function AdminBlockedTimeForm({ isEdit, item }) {
  const create = useCreateBlockedTime();
  const update = useUpdateBlockedTime();

  return (
    <BlockedTimeForm
      isEdit={isEdit}
      item={item}
      create={create}
      update={update}
      listPath={LIST_PATH}
    />
  );
}
