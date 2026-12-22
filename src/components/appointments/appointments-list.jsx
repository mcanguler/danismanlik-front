"use client";

import {useEffect, useMemo, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
    CircleAlert,
    CreditCard,
    ExternalLink,
    LoaderCircle,
    Pencil,
    Plus,
    Search,
    X,
    CalendarX2,
} from "lucide-react";
import {Button} from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {SiteConfirmModal} from "@/components/ui/site-modal";
import {toast} from "@/components/ui/toast";
import {ApiError} from "@/lib/api";
import {useAuthStore} from "@/lib/auth";
import {useAuth} from "@/lib/auth-hooks";
import {formatDateTimeTr} from "@/lib/format";
import {useUrlFilters} from "@/lib/use-url-filters";
import {
    APPOINTMENT_STATUS_LABELS,
    APPOINTMENT_STATUSES,
    appointmentStatusLabel,
    formatDateLabel,
    formatTimeLabel,
    getErrorMessage,
    appointmentCancelReasonLabel,
    useAppointmentsQuery,
    useCancelAppointment,
} from "@/lib/appointments";
import {AppointmentStatusBadge} from "@/components/appointments/appointment-status-badge";

const CANCELLABLE_STATUSES = [
    APPOINTMENT_STATUSES.PENDING,
    APPOINTMENT_STATUSES.CONFIRMED,
];

function canCancel(status) {
    return CANCELLABLE_STATUSES.includes(status);
}

/**
 * Ödenmemiş randevu için "Ödemeyi Tamamla" bağlantısı.
 * Tercihen uygulama içi /odeme/{orderId}; yoksa backend'in payment_url'i.
 */
function appointmentPaymentHref(appointment) {
    if (appointment.orderId) return `/odeme/${appointment.orderId}`;
    return appointment.paymentUrl || null;
}

const FILTER_DEFAULTS = {durum: "", zaman: "", ara: "", sira: "yeni"};

const FILTER_SELECT_CLASS =
    "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const EMPTY_STATE_COPY = {
    CONSULTANT: {
        title: "Henüz randevunuz yok",
        description:
            "Danışanlarınız randevu aldığında burada listelenir. Kendiniz eklemek için “Randevu Ekle” düğmesini kullanabilirsiniz.",
    },
    ADMIN: {
        title: "Randevu bulunmuyor",
        description:
            "Sistemde kayıtlı randevu yok. Yeni randevu eklemek için “Randevu Ekle” düğmesini kullanabilirsiniz.",
    },
    CUSTOMER: {
        title: "Randevunuz bulunmuyor",
        description: "Geçerli bir randevunuz bulunmamaktadır.",
    },
};

function searchText(appointment) {
    return [
        appointment.customerName,
        appointment.consultantName,
        appointment.serviceName,
    ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr");
}

function startTimeOf(appointment) {
    const time = appointment.startAt ? new Date(appointment.startAt).getTime() : NaN;
    return Number.isFinite(time) ? time : 0;
}

/** P05-B05: İstemci tarafı filtre + sıralama (liste tek seferde geliyor). */
function applyFilters(appointments, filters, now) {
    const term = filters.ara.trim().toLocaleLowerCase("tr");
    const list = appointments.filter((appointment) => {
        if (filters.durum && appointment.status !== filters.durum) return false;
        if (filters.zaman === "yaklasan" && startTimeOf(appointment) <= now) return false;
        if (filters.zaman === "gecmis" && startTimeOf(appointment) > now) return false;
        if (term && !searchText(appointment).includes(term)) return false;
        return true;
    });
    const direction = filters.sira === "eski" ? 1 : -1;
    return [...list].sort(
        (a, b) => direction * (startTimeOf(a) - startTimeOf(b))
    );
}

function MeetingLink({appointment, className}) {
    if (
        appointment.status !== APPOINTMENT_STATUSES.CONFIRMED ||
        !appointment.effectiveMeetingUrl
    ) {
        return null;
    }
    return (
        <a
            className={className}
            data-testid="gorusmeye-katil"
            href={appointment.effectiveMeetingUrl}
            rel="noopener noreferrer"
            target="_blank"
        >
            <ExternalLink className="size-3.5"/>
            Görüşmeye Katıl
        </a>
    );
}

function PaymentDueNote({appointment}) {
    if (!appointment.paymentDueAt) return null;
    return (
        <span className="text-xs text-muted-foreground" data-testid="son-odeme">
            Son ödeme: {formatDateTimeTr(appointment.paymentDueAt)}
        </span>
    );
}

function AppointmentRowCells({appointment, role}) {
    return (
        <>
            {role === "ADMIN" && (
                <TableCell className="pl-4 font-medium">
                    {appointment.consultantName}
                </TableCell>
            )}
            {role === "CUSTOMER" && (
                <TableCell className="pl-4 font-medium">
                    {appointment.consultantName}
                </TableCell>
            )}
            {(role === "ADMIN" || role === "CONSULTANT") && (
                <TableCell className={role === "CONSULTANT" ? "pl-4 font-medium" : ""}>
                    {appointment.customerName}
                </TableCell>
            )}
            <TableCell className="text-muted-foreground">
                {appointment.serviceName ?? "—"}
            </TableCell>
            <TableCell className="whitespace-nowrap">
        <span className="font-medium">
          {formatDateLabel(appointment.startAt)}
        </span>
                <span className="ml-1.5 text-muted-foreground">
          {formatTimeLabel(appointment.startAt)}
        </span>
                {appointment.endAt && (
                    <span className="text-muted-foreground">
            {" "}
                        - {formatTimeLabel(appointment.endAt)}
          </span>
                )}
            </TableCell>
            <TableCell>
                <AppointmentStatusBadge
                    label={appointmentStatusLabel(appointment)}
                    status={appointment.status}
                />
                {appointmentCancelReasonLabel(appointment) && (
                    <p className="mt-1 max-w-48 text-xs text-muted-foreground">
                        {appointmentCancelReasonLabel(appointment)}
                    </p>
                )}
            </TableCell>
        </>
    );
}

export function AppointmentsList() {
    const router = useRouter();
    const {user} = useAuth();
    const role = user?.role;
    const endSession = useAuthStore((state) => state.endSession);
    const [cancelling, setCancelling] = useState(null);
    const cancelMutation = useCancelAppointment();

    const query = useAppointmentsQuery();
    const appointments = useMemo(() => query.data ?? [], [query.data]);
    const [filters, setFilters] = useUrlFilters(FILTER_DEFAULTS);
    const fetchedAt = query.dataUpdatedAt;
    const visibleAppointments = useMemo(
        () => applyFilters(appointments, filters, fetchedAt),
        [appointments, filters, fetchedAt]
    );
    const filtersActive = Boolean(filters.durum || filters.zaman || filters.ara.trim());
    const updateFilter = (key, value) =>
        setFilters((prev) => ({...prev, [key]: value}));
    const clearFilters = () => setFilters({...FILTER_DEFAULTS});
    const emptyCopy = EMPTY_STATE_COPY[role] ?? EMPTY_STATE_COPY.CUSTOMER;

    useEffect(() => {
        if (query.isError && query.error instanceof ApiError && query.error.status === 401) {
            endSession();
        }
    }, [query.isError, query.error, endSession]);

    const handleCancel = () => {
        if (!cancelling) return;
        cancelMutation.mutate(cancelling.id, {
            onSuccess: () => {
                toast.add({title: "Randevu iptal edildi", type: "success"});
                setCancelling(null);
            },
            onError: (error) => {
                if (error instanceof ApiError && error.status === 401) {
                    endSession();
                    setCancelling(null);
                    return;
                }
                if (error instanceof ApiError && error.status === 422) {
                    toast.add({
                        title: "Bu randevu iptal edilemez.",
                        description: error.message || undefined,
                        type: "error",
                    });
                } else {
                    toast.add({
                        title: "Randevu iptal edilemedi",
                        description: getErrorMessage(error),
                        type: "error",
                    });
                }
                setCancelling(null);
            },
        });
    };

    const showConsultantColumn = role === "ADMIN" || role === "CUSTOMER";
    const showCustomerColumn = role === "ADMIN" || role === "CONSULTANT";

    return (
        <div className="w-full flex-1 px-4 py-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">Randevular</h1>
                    {query.isSuccess && (
                        <p className="mt-0.5 text-sm text-muted-foreground" data-testid="randevu-sayaci">
                            {filtersActive
                                ? `${visibleAppointments.length} / ${appointments.length} randevu`
                                : `${appointments.length} randevu`}
                        </p>
                    )}
                    {role === "CUSTOMER" && (
                        <p className="mt-1 text-xs text-muted-foreground">
                            Randevu saatini değiştirmek için randevunuzu iptal edip yeni bir randevu oluşturabilirsiniz.
                        </p>
                    )}
                </div>
                {(role === "ADMIN" || role === "CONSULTANT") && (
                    <Button
                        onClick={() => router.push("/appointments/yeni")}
                        type="button"
                    >
                        <Plus className="size-4"/>
                        Randevu Ekle
                    </Button>
                )}
            </div>

            {query.isSuccess && appointments.length > 0 && (
                <div
                    className="mt-4 flex flex-wrap items-center gap-2"
                    data-testid="randevu-filtreleri"
                >
                    <div className="relative min-w-52 flex-1 sm:max-w-xs">
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        />
                        <input
                            aria-label="Randevu ara"
                            className={`${FILTER_SELECT_CLASS} w-full pl-8`}
                            onChange={(event) => updateFilter("ara", event.target.value)}
                            placeholder={
                                role === "CUSTOMER"
                                    ? "Danışman veya hizmet adıyla ara"
                                    : role === "ADMIN"
                                        ? "Danışan, danışman veya hizmet adıyla ara"
                                        : "Danışan veya hizmet adıyla ara"
                            }
                            type="search"
                            value={filters.ara}
                        />
                    </div>
                    <select
                        aria-label="Durum filtresi"
                        className={FILTER_SELECT_CLASS}
                        onChange={(event) => updateFilter("durum", event.target.value)}
                        value={filters.durum}
                    >
                        <option value="">Tüm durumlar</option>
                        {Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Zaman filtresi"
                        className={FILTER_SELECT_CLASS}
                        onChange={(event) => updateFilter("zaman", event.target.value)}
                        value={filters.zaman}
                    >
                        <option value="">Tümü</option>
                        <option value="yaklasan">Yaklaşan</option>
                        <option value="gecmis">Geçmiş</option>
                    </select>
                    <select
                        aria-label="Sıralama"
                        className={FILTER_SELECT_CLASS}
                        onChange={(event) => updateFilter("sira", event.target.value)}
                        value={filters.sira}
                    >
                        <option value="yeni">En yeni önce</option>
                        <option value="eski">En eski önce</option>
                    </select>
                </div>
            )}

            <div className="mt-4">
                {query.isPending && (
                    <div className="flex justify-center py-16">
                        <LoaderCircle className="size-6 animate-spin text-muted-foreground"/>
                    </div>
                )}

                {query.isError && (
                    <div
                        className="flex flex-col items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-10 text-center">
                        <CircleAlert className="size-6 text-destructive"/>
                        <p className="text-sm text-muted-foreground">
                            {getErrorMessage(query.error)}
                        </p>
                        <Button variant="outline" onClick={() => query.refetch()}>
                            Tekrar Dene
                        </Button>
                    </div>
                )}

                {query.isSuccess && appointments.length === 0 && (
                    <div
                        className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center"
                        data-testid="randevu-bos-durum"
                    >
                        <p className="text-sm font-medium">{emptyCopy.title}</p>
                        <p className="max-w-md text-sm text-muted-foreground">
                            {emptyCopy.description}
                        </p>
                        {role === "CUSTOMER" && (
                            <Button render={<Link href="/hizmetler"/>} type="button">
                                Randevu Al
                            </Button>
                        )}
                    </div>
                )}

                {query.isSuccess &&
                    appointments.length > 0 &&
                    visibleAppointments.length === 0 && (
                        <div
                            className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-12 text-center"
                            data-testid="randevu-filtre-bos"
                        >
                            <p className="text-sm text-muted-foreground">
                                Seçili filtrelere uygun randevu bulunamadı.
                            </p>
                            <Button onClick={clearFilters} size="sm" type="button" variant="outline">
                                Filtreleri temizle
                            </Button>
                        </div>
                    )}

                {query.isSuccess && visibleAppointments.length > 0 && (
                    <>
                        <div className="hidden overflow-hidden rounded-xl border md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {showConsultantColumn && <TableHead className="pl-4">Danışman</TableHead>}
                                        {showCustomerColumn && <TableHead
                                            className={showConsultantColumn ? "" : "pl-4"}>Müşteri</TableHead>}
                                        <TableHead>Hizmet</TableHead>
                                        <TableHead>Tarih / Saat</TableHead>
                                        <TableHead>Durum</TableHead>
                                        <TableHead className="pr-4 text-right">İşlemler</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {visibleAppointments.map((appointment) => (
                                        <TableRow key={appointment.id}>
                                            <AppointmentRowCells appointment={appointment} role={role}/>
                                            <TableCell className="pr-4">
                                                <div className="flex items-center justify-end gap-1">
                                                    <MeetingLink
                                                        appointment={appointment}
                                                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors hover:bg-accent/50"
                                                    />
                                                    {role === "CUSTOMER" &&
                                                        appointmentPaymentHref(appointment) && (
                                                            <PaymentDueNote appointment={appointment}/>
                                                        )}
                                                    {role === "CUSTOMER" &&
                                                        appointmentPaymentHref(appointment) && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8"
                                                                render={
                                                                    <Link
                                                                        href={appointmentPaymentHref(appointment)}
                                                                    />
                                                                }
                                                            >
                                                                <CreditCard className="size-3.5"/>
                                                                Ödemeyi Tamamla
                                                            </Button>
                                                        )}
                                                    {(role === "ADMIN" || role === "CONSULTANT") && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            render={
                                                                <Link href={`/appointments/${appointment.id}/edit`}/>
                                                            }
                                                            aria-label="Randevuyu düzenle"
                                                        >
                                                            <Pencil className="size-4"/>
                                                        </Button>
                                                    )}
                                                    {canCancel(appointment.status) && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            className="text-destructive hover:text-destructive"
                                                            onClick={() => setCancelling(appointment)}
                                                            aria-label="Randevuyu iptal et"
                                                        >
                                                            <X className="size-4"/>
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="flex flex-col gap-3 md:hidden">
                            {visibleAppointments.map((appointment) => (
                                <div key={appointment.id} className="rounded-xl border bg-card p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">
                                                {role === "CUSTOMER"
                                                    ? appointment.consultantName
                                                    : appointment.customerName}
                                            </p>
                                            <p className="mt-0.5 truncate text-sm text-muted-foreground">
                                                {appointment.serviceName ?? "—"}
                                            </p>
                                        </div>
                                        <AppointmentStatusBadge
                                            label={appointmentStatusLabel(appointment)}
                                            status={appointment.status}
                                        />
                                    </div>
                                    <div className="mt-2 flex flex-col gap-0.5 text-xs text-muted-foreground">
                                        {role === "ADMIN" && (
                                            <p>
                                                Danışman: {appointment.consultantName} · Müşteri:{" "}
                                                {appointment.customerName}
                                            </p>
                                        )}
                                        <p>
                                            {formatDateLabel(appointment.startAt)} ·{" "}
                                            {formatTimeLabel(appointment.startAt)}
                                            {appointment.endAt
                                                ? ` - ${formatTimeLabel(appointment.endAt)}`
                                                : ""}
                                        </p>
                                        {role === "CUSTOMER" &&
                                            appointmentPaymentHref(appointment) && (
                                                <PaymentDueNote appointment={appointment}/>
                                            )}
                                        {appointmentCancelReasonLabel(appointment) && (
                                            <p>{appointmentCancelReasonLabel(appointment)}</p>
                                        )}
                                    </div>
                                    <MeetingLink
                                        appointment={appointment}
                                        className="mt-3 flex h-9 items-center justify-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent/50"
                                    />
                                    {(canCancel(appointment.status) ||
                                        role === "ADMIN" ||
                                        role === "CONSULTANT" ||
                                        (role === "CUSTOMER" &&
                                            appointmentPaymentHref(appointment))) && (
                                        <div className="mt-3 flex items-center gap-2">
                                            {role === "CUSTOMER" &&
                                                appointmentPaymentHref(appointment) && (
                                                    <Link
                                                        href={appointmentPaymentHref(appointment)}
                                                        className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
                                                        <CreditCard className="size-3.5"/>
                                                        Ödemeyi Tamamla
                                                    </Link>
                                                )}
                                            {(role === "ADMIN" || role === "CONSULTANT") && (
                                                <Link href={`/appointments/${appointment.id}/edit`}
                                                      className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                                                    <Pencil className="size-3.5"/>
                                                    Düzenle
                                                </Link>

                                            )}
                                            {canCancel(appointment.status) && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-9 flex-1 text-destructive hover:text-destructive"
                                                    onClick={() => setCancelling(appointment)}
                                                >
                                                    <X className="size-3.5"/>
                                                    İptal Et
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            <SiteConfirmModal
                cancelLabel="Vazgeç"
                confirmLabel="Randevuyu İptal Et"
                danger
                description={
                    cancelling
                        ? cancelling.customer_service_package_id
                            // Paketten karşılanan randevu: ödeme/iade yok, seans hakkı pakete döner.
                            ? `${cancelling.serviceName ? `${cancelling.serviceName} · ` : ""}${formatDateLabel(cancelling.startAt)} ${formatTimeLabel(cancelling.startAt)} tarihli randevu iptal edilecek. Bu randevu paketinizden karşılandığı için kullanılan seans hakkı paketinize iade edilecek. Kayıt "İptal Edildi" durumunda kalır; bu işlem geri alınamaz.`
                            : `${cancelling.serviceName ? `${cancelling.serviceName} · ` : ""}${formatDateLabel(cancelling.startAt)} ${formatTimeLabel(cancelling.startAt)} tarihli randevu iptal edilecek. Ödemesi beklenen sipariş varsa o da iptal edilir; ödenmiş randevularda iade için bizimle iletişime geçin. Kayıt "İptal Edildi" durumunda kalır; bu işlem geri alınamaz.`
                        : "Randevu iptal edilecek."
                }
                icon={CalendarX2}
                onConfirm={handleCancel}
                onOpenChange={(open) => {
                    if (!open) setCancelling(null);
                }}
                open={Boolean(cancelling)}
                pending={cancelMutation.isPending}
                pendingLabel="İptal ediliyor..."
                title="Randevuyu iptal et"
            />
        </div>
    );
}
