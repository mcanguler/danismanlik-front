"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlert,
  Eye,
  LoaderCircle,
  Mail,
  Pencil,
  Phone as PhoneIcon,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import {
  useCustomersPageQuery,
  useDeleteCustomer,
  useUpdateCustomerStatus,
} from "@/lib/customers";
import { useUrlFilters } from "@/lib/use-url-filters";

const LIST_PATH = "/dashboard/admin/musteriler";

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

export function CustomersManager() {
  const router = useRouter();
  const [deleting, setDeleting] = useState(null);
  // Silme engellendiğinde (ör. siparişi olan müşteri) pencerede gösterilecek neden.
  const [deleteBlocked, setDeleteBlocked] = useState(null);
  const [statusPendingId, setStatusPendingId] = useState(null);
  const deleteMutation = useDeleteCustomer();
  const statusMutation = useUpdateCustomerStatus();

  // P11-B03: arama, durum filtresi ve sayfalama (URL ile eşlenir).
  const [filters, setFilters] = useUrlFilters({ page: 1, search: "", status: "" });
  const { page, search, status } = filters;
  const [searchInput, setSearchInput] = useState(search);
  // URL'den sonradan okunan arama (ör. istemci geçişi) kutuya da yansısın;
  // aksi hâlde gecikmeli eşitleme boş kutu değeriyle aramayı siler.
  const [syncedSearch, setSyncedSearch] = useState(search);
  if (search !== syncedSearch) {
    setSyncedSearch(search);
    if (search !== searchInput.trim()) setSearchInput(search);
  }

  useEffect(() => {
    const value = searchInput.trim();
    if (value === search) return undefined;
    const timer = setTimeout(
      () => setFilters((current) => ({ ...current, search: value, page: 1 })),
      300
    );
    return () => clearTimeout(timer);
  }, [searchInput, search, setFilters]);

  const query = useCustomersPageQuery({
    page,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  });
  const customers = query.data?.items ?? [];
  const meta = query.data?.meta;
  const filtered = Boolean(search || status);
  const setPage = (next) =>
    setFilters((current) => ({ ...current, page: next }));

  const closeDeleteDialog = () => {
    setDeleting(null);
    setDeleteBlocked(null);
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteMutation.mutate(deleting.id, {
      onSuccess: () => {
        toast.add({ title: "Müşteri silindi", type: "success" });
        closeDeleteDialog();
      },
      onError: (error) => {
        // 422: silme iş kuralı gereği engellendi; pencere açık kalır ve
        // pasif yapma seçeneği sunulur.
        if (error instanceof ApiError && error.status === 422) {
          const reason = error.errors?.customer;
          setDeleteBlocked(
            (Array.isArray(reason) ? reason[0] : reason) || getErrorMessage(error)
          );
          return;
        }
        toast.add({
          title: "Silme başarısız",
          description: getErrorMessage(error),
          type: "error",
        });
        closeDeleteDialog();
      },
    });
  };

  const changeStatus = (customer, isActive, { onDone } = {}) => {
    setStatusPendingId(customer.id);
    statusMutation.mutate(
      { id: customer.id, isActive },
      {
        onSuccess: () => {
          toast.add({
            title: isActive ? "Müşteri aktif yapıldı" : "Müşteri pasif yapıldı",
            description: isActive
              ? undefined
              : "Müşteri artık giriş yapamaz; açık oturumları kapatıldı.",
            type: "success",
          });
          onDone?.();
        },
        onError: (error) =>
          toast.add({
            title: "Durum güncellenemedi",
            description: getErrorMessage(error),
            type: "error",
          }),
        onSettled: () => setStatusPendingId(null),
      }
    );
  };

  return (
    <div className="w-full flex-1 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Müşteriler</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {meta ? `${meta.total} müşteri` : "Tüm müşteriler"}
            {filtered && meta ? " (filtreli)" : ""}
          </p>
        </div>
        <Button
          size="lg"
          className="h-10"
          onClick={() => router.push(`${LIST_PATH}/yeni`)}
        >
          <Plus className="size-4" />
          Yeni Müşteri
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            aria-label="Müşteri ara"
            className="h-9 w-64 max-w-full rounded-lg border border-input bg-transparent pl-8 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Ad, telefon veya e-posta ara"
            type="search"
            value={searchInput}
          />
        </div>
        <select
          aria-label="Durum"
          className="h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          onChange={(event) =>
            setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))
          }
          value={status}
        >
          <option value="">Tüm durumlar</option>
          <option value="active">Aktif</option>
          <option value="inactive">Pasif</option>
        </select>
        {filtered && (
          <Button
            onClick={() => {
              setSearchInput("");
              setFilters({ page: 1, search: "", status: "" });
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            Filtreleri temizle
          </Button>
        )}
      </div>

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

        {query.isSuccess && customers.length === 0 && filtered && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <Search className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Sonuç bulunamadı</p>
            <p className="text-sm text-muted-foreground">
              Aramanızı ya da durum filtresini değiştirin.
            </p>
          </div>
        )}

        {query.isSuccess && customers.length === 0 && !filtered && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <Users className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Henüz müşteri yok</p>
            <p className="text-sm text-muted-foreground">
              İlk müşteriyi ekleyerek başlayın
            </p>
            <Button variant="outline" onClick={() => router.push(`${LIST_PATH}/yeni`)}>
              <Plus className="size-4" />
              Yeni Müşteri
            </Button>
          </div>
        )}

        {query.isSuccess && customers.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Müşteri</TableHead>
                    <TableHead>Telefon</TableHead>
                    <TableHead>E-posta</TableHead>
                    <TableHead>Adres</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead className="pr-4 text-right">İşlemler</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((item) => (
                    <TableRow
                      className={item.is_active ? undefined : "bg-muted/40"}
                      key={item.id}
                    >
                      <TableCell className="pl-4 font-medium">
                        <span className={item.is_active ? undefined : "text-muted-foreground"}>
                          {item.name}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.phone || "—"}
                      </TableCell>
                      <TableCell className="max-w-[10rem] truncate text-muted-foreground">
                        {item.email || "—"}
                      </TableCell>
                      <TableCell>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
                          {item.addressesCount}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            aria-label={`${item.name} ${item.is_active ? "pasif yap" : "aktif yap"}`}
                            checked={item.is_active}
                            disabled={statusPendingId === item.id}
                            onCheckedChange={(checked) => changeStatus(item, checked)}
                          />
                          <StatusBadge active={item.is_active} />
                        </div>
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              router.push(`${LIST_PATH}/${item.id}`)
                            }
                            aria-label={`${item.name} detayı`}
                          >
                            <Eye className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              router.push(`${LIST_PATH}/${item.id}/duzenle`)
                            }
                            aria-label={`${item.name} düzenle`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(item)}
                            aria-label={`${item.name} sil`}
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
              {customers.map((item) => (
                <div key={item.id} className="rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                        <PhoneIcon className="size-3.5 shrink-0" />
                        {item.phone || "—"}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                        <Mail className="size-3.5 shrink-0" />
                        {item.email || "—"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground">
                      {item.addressesCount} adres
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">Durum</span>
                      <StatusBadge active={item.is_active} />
                    </div>
                    <Switch
                      aria-label={`${item.name} ${item.is_active ? "pasif yap" : "aktif yap"}`}
                      checked={item.is_active}
                      disabled={statusPendingId === item.id}
                      onCheckedChange={(checked) => changeStatus(item, checked)}
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1"
                      onClick={() => router.push(`${LIST_PATH}/${item.id}`)}
                    >
                      <Eye className="size-3.5" />
                      Detay
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1"
                      onClick={() =>
                        router.push(`${LIST_PATH}/${item.id}/duzenle`)
                      }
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

            {meta && meta.lastPage > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <Button
                  disabled={meta.currentPage <= 1}
                  onClick={() => setPage(meta.currentPage - 1)}
                  size="sm"
                  variant="outline"
                >
                  Önceki
                </Button>
                <span className="text-sm text-muted-foreground">
                  Sayfa {meta.currentPage} / {meta.lastPage}
                </span>
                <Button
                  disabled={meta.currentPage >= meta.lastPage}
                  onClick={() => setPage(meta.currentPage + 1)}
                  size="sm"
                  variant="outline"
                >
                  Sonraki
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) closeDeleteDialog();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteBlocked ? "Müşteri silinemiyor" : "Müşteriyi sil"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteBlocked ? (
                deleteBlocked
              ) : (
                <>
                  &quot;{deleting?.name ?? ""}&quot; ve müşteriye ait randevu,
                  adres ve paket kayıtları kalıcı olarak silinecek. Bu işlem
                  geri alınamaz. Müşteriyi yalnızca engellemek istiyorsanız
                  pasif yapmanız önerilir.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-10">Vazgeç</AlertDialogCancel>
            {deleting?.is_active && (
              <Button
                className="h-10"
                disabled={statusPendingId === deleting?.id || deleteMutation.isPending}
                onClick={() =>
                  changeStatus(deleting, false, { onDone: closeDeleteDialog })
                }
                type="button"
                variant={deleteBlocked ? "default" : "outline"}
              >
                {statusPendingId === deleting?.id && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                Pasif Yap
              </Button>
            )}
            {!deleteBlocked && (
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
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}