"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarX2, CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SiteConfirmModal } from "@/components/ui/site-modal";
import { ApiError } from "@/lib/api";
import { toast } from "@/components/ui/toast";
import { ROLES, useAuthStore } from "@/lib/auth";
import { useAuth } from "@/lib/auth-hooks";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_LABELS,
  allowedAppointmentStatuses,
  appointmentStatusLabel,
  awaitingPayment,
  formatDateLabel,
  splitConsentStamp,
  formatTimeLabel,
  getErrorMessage,
  useAppointmentQuery,
  useUpdateAppointment,
} from "@/lib/appointments";
import { AppointmentStatusBadge } from "@/components/appointments/appointment-status-badge";

const selectClassName =
  "h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30";

const STATUS_OPTIONS = [
  APPOINTMENT_STATUSES.PENDING,
  APPOINTMENT_STATUSES.CONFIRMED,
  APPOINTMENT_STATUSES.COMPLETED,
  APPOINTMENT_STATUSES.CANCELLED,
];

const EDITABLE_FIELDS = ["notes", "status", "meeting_url"];

const MEETING_URL_ERROR = "Görüşme linki geçerli bir https:// adresi olmalı.";

function fieldErrorsFromApiError(error) {
  if (!(error instanceof ApiError) || !error.errors) return {};
  const fieldErrors = {};
  for (const [field, messages] of Object.entries(error.errors)) {
    if (!EDITABLE_FIELDS.includes(field)) continue;
    fieldErrors[field] = Array.isArray(messages) ? messages[0] : messages;
  }
  return fieldErrors;
}

function isValidMeetingUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && value.length <= 500;
  } catch {
    return false;
  }
}

/** P05-B09 / P06-B01: Durum alanının altındaki açıklama. */
function statusHelpText(appointment, allowed) {
  if (
    appointment.status === APPOINTMENT_STATUSES.COMPLETED ||
    appointment.status === APPOINTMENT_STATUSES.CANCELLED
  ) {
    return "Bu randevunun durumu artık değiştirilemez; yalnızca notu düzenleyebilirsiniz.";
  }
  if (awaitingPayment(appointment)) {
    return "Bu randevunun ödemesi bekleniyor. Ödeme tamamlandığında randevu otomatik olarak onaylanır.";
  }
  if (
    appointment.status === APPOINTMENT_STATUSES.CONFIRMED &&
    !allowed.includes(APPOINTMENT_STATUSES.COMPLETED)
  ) {
    return "Randevu saati geldikten sonra “Tamamlandı” olarak işaretleyebilirsiniz.";
  }
  return null;
}

function EditFormContent({ appointment }) {
  const router = useRouter();
  const { user } = useAuth();
  const endSession = useAuthStore((state) => state.endSession);
  const update = useUpdateAppointment();
  // P06-B10: Kayıttan sonra role göre randevu listesine dönülür.
  const listPath =
    user?.role === ROLES.ADMIN ? "/dashboard/admin/randevular" : "/appointments";

  const [now] = useState(() => Date.now());
  const allowedStatuses = allowedAppointmentStatuses(appointment, now);
  const statusLocked = allowedStatuses.length <= 1;
  const helpText = statusHelpText(appointment, allowedStatuses);

  const [status, setStatus] = useState(appointment.status);
  // Sözleşme onayı damgası düzenleme alanında gösterilmez, kayıtta korunur.
  const [{ text: initialNotes, stamp: consentStamp }] = useState(() =>
    splitConsentStamp(appointment.notes)
  );
  const [notes, setNotes] = useState(initialNotes);
  const [meetingUrl, setMeetingUrl] = useState(appointment.meetingUrl ?? "");
  const [errors, setErrors] = useState({});
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const submit = () => {
    const trimmedMeetingUrl = meetingUrl.trim();
    const notesWithStamp = [notes.trim(), consentStamp].filter(Boolean).join(" ");
    const payload = { notes: notesWithStamp || null };
    // Durum yalnız değiştiyse gönderilir (aynı duruma "geçiş" gereksiz).
    if (status !== appointment.status) payload.status = status;
    if (trimmedMeetingUrl !== (appointment.meetingUrl ?? "")) {
      payload.meeting_url = trimmedMeetingUrl || null;
    }

    update.mutate(
      { id: appointment.id, payload },
      {
        onSuccess: () => {
          setConfirmCancelOpen(false);
          toast.add({ title: "Randevu güncellendi", type: "success" });
          router.push(listPath);
        },
        onError: (error) => {
          setConfirmCancelOpen(false);
          if (error instanceof ApiError && error.status === 401) {
            endSession();
            return;
          }
          const fieldErrors = fieldErrorsFromApiError(error);
          if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
          toast.add({
            title: "Randevu güncellenemedi",
            description: getErrorMessage(error),
            type: "error",
          });
        },
      }
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setErrors({});
    if (!isValidMeetingUrl(meetingUrl.trim())) {
      setErrors({ meeting_url: MEETING_URL_ERROR });
      return;
    }
    // P06-B15: İptal geri alınamaz; onay penceresi açılır.
    if (
      status === APPOINTMENT_STATUSES.CANCELLED &&
      appointment.status !== APPOINTMENT_STATUSES.CANCELLED
    ) {
      setConfirmCancelOpen(true);
      return;
    }
    submit();
  };

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div className="rounded-lg border bg-muted/30 p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {appointment.customerName}
                </p>
                <p className="mt-0.5 truncate text-muted-foreground">
                  {appointment.consultantName}
                  {appointment.serviceName ? ` · ${appointment.serviceName}` : ""}
                </p>
              </div>
              <AppointmentStatusBadge
                label={appointmentStatusLabel(appointment)}
                status={appointment.status}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {formatDateLabel(appointment.startAt)} ·{" "}
              {formatTimeLabel(appointment.startAt)}
              {appointment.endAt
                ? ` - ${formatTimeLabel(appointment.endAt)}`
                : ""}
            </p>
            <p className="mt-1 text-xs text-muted-foreground" data-testid="saat-salt-okunur">
              Randevu saati bu ekrandan değiştirilemez. Saati değiştirmek için
              randevuyu iptal edip yeni bir randevu oluşturun.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="status">Durum</Label>
            <select
              id="status"
              className={selectClassName}
              aria-describedby={helpText ? "status-help" : undefined}
              aria-invalid={Boolean(errors.status)}
              disabled={statusLocked}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option
                  disabled={!allowedStatuses.includes(option)}
                  key={option}
                  value={option}
                >
                  {APPOINTMENT_STATUS_LABELS[option]}
                </option>
              ))}
            </select>
            {helpText && (
              <p
                className="text-xs text-muted-foreground"
                data-testid="durum-aciklama"
                id="status-help"
              >
                {helpText}
              </p>
            )}
            {errors.status && (
              <p className="text-xs text-destructive" data-testid="durum-hatasi" role="alert">
                {errors.status}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="meeting_url">Görüşme linki (opsiyonel)</Label>
            <Input
              id="meeting_url"
              type="url"
              inputMode="url"
              placeholder="https://meet.google.com/..."
              aria-describedby="meeting_url-help"
              aria-invalid={Boolean(errors.meeting_url)}
              value={meetingUrl}
              onChange={(event) => setMeetingUrl(event.target.value)}
            />
            <p className="text-xs text-muted-foreground" id="meeting_url-help">
              Danışana onay ve hatırlatma bildirimlerinde gönderilir. Boş
              bırakılırsa genel görüşme linki kullanılır.
            </p>
            {errors.meeting_url && (
              <p className="text-xs text-destructive" role="alert">
                {errors.meeting_url}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Not</Label>
            <Textarea
              id="notes"
              rows={4}
              placeholder="Randevu ile ilgili notlar"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            {errors.notes && (
              <p className="text-xs text-destructive">{errors.notes}</p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-10"
              render={<Link href={listPath} />}
            >
              Vazgeç
            </Button>
            <Button type="submit" className="h-10" disabled={update.isPending}>
              {update.isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {update.isPending ? "Kaydediliyor..." : "Kaydet"}
            </Button>
          </div>
        </form>
      </CardContent>

      <SiteConfirmModal
        cancelLabel="Vazgeç"
        confirmLabel="Randevuyu İptal Et"
        danger
        description={`${appointment.serviceName ? `${appointment.serviceName} · ` : ""}${formatDateLabel(appointment.startAt)} ${formatTimeLabel(appointment.startAt)} tarihli randevu iptal edilecek. Ödemesi beklenen sipariş iptal edilir, kullanılan paket hakkı iade edilir. Kayıt "İptal Edildi" durumunda kalır; bu işlem geri alınamaz.`}
        icon={CalendarX2}
        onConfirm={submit}
        onOpenChange={(open) => {
          if (!update.isPending) setConfirmCancelOpen(open);
        }}
        open={confirmCancelOpen}
        pending={update.isPending}
        pendingLabel="İptal ediliyor..."
        title="Randevuyu iptal et"
      />
    </Card>
  );
}

export function AppointmentEditForm({ id }) {
  const endSession = useAuthStore((state) => state.endSession);
  const query = useAppointmentQuery(id);

  useEffect(() => {
    if (query.isError && query.error instanceof ApiError && query.error.status === 401) {
      endSession();
    }
  }, [query.isError, query.error, endSession]);

  const apiError =
    query.isError && query.error instanceof ApiError ? query.error : null;

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight">
          Randevuyu Düzenle
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Randevunun durumunu ve notlarını güncelleyin
        </p>
      </div>

      {query.isPending && (
        <div className="flex justify-center py-16">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {query.isError && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
          <CircleAlert className="size-6 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {apiError?.status === 404
              ? "Kayıt bulunamadı"
              : getErrorMessage(query.error)}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {apiError?.status !== 404 && (
              <Button variant="outline" onClick={() => query.refetch()}>
                Tekrar Dene
              </Button>
            )}
            <Button variant="outline" render={<Link href="/appointments" />}>
              Randevulara Dön
            </Button>
          </div>
        </div>
      )}

      {query.isSuccess && query.data && (
        <EditFormContent key={query.data.id} appointment={query.data} />
      )}
    </div>
  );
}
