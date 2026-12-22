"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CircleAlert,
  Image as ImageIcon,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { useDeleteService, useServicesQuery } from "@/lib/services";

const LIST_PATH = "/dashboard/admin/hizmetler";

const STATUS_FILTERS = [
  { label: "Tümü", value: "all" },
  { label: "Aktif", value: "1" },
  { label: "Pasif", value: "0" },
];

const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function normalizeSearch(value) {
  return String(value ?? "").trim().toLocaleLowerCase("tr-TR");
}

function categoryIdOf(service) {
  const id = service.service_category_id ?? service.service_category?.id;
  return id == null ? "" : String(id);
}

function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  return "Beklenmeyen bir hata oluştu";
}

function ServiceAvatar({ service }) {
  return (
    <Avatar className="size-8 rounded-lg after:rounded-lg">
      <AvatarImage src={service.image} alt={service.name} className="rounded-lg" />
      <AvatarFallback className="rounded-lg">
        <ImageIcon className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}

export function ServicesManager() {
  const router = useRouter();
  const [deleting, setDeleting] = useState(null);
  const deleteMutation = useDeleteService();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("");

  const query = useServicesQuery();
  const services = query.data ?? [];

  // Kategori seçenekleri listedeki hizmetlerden türetilir (ek istek yok).
  const categoryOptions = [];
  const seenCategoryIds = new Set();
  for (const service of services) {
    const id = categoryIdOf(service);
    if (!id || seenCategoryIds.has(id)) continue;
    seenCategoryIds.add(id);
    categoryOptions.push({
      id,
      name: service.service_category?.name ?? `Kategori #${id}`,
    });
  }
  categoryOptions.sort((a, b) => a.name.localeCompare(b.name, "tr"));

  const searchTerm = normalizeSearch(search);
  const isFiltered = searchTerm !== "" || status !== "all" || categoryId !== "";
  const filteredServices = services.filter((item) => {
    if (status !== "all" && String(Number(item.is_active)) !== status) {
      return false;
    }
    if (categoryId && categoryIdOf(item) !== categoryId) return false;
    if (searchTerm && !normalizeSearch(item.name).includes(searchTerm)) {
      return false;
    }
    return true;
  });
  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setCategoryId("");
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteMutation.mutate(deleting.id, {
      onSuccess: () => {
        toast.add({ title: "Hizmet silindi", type: "success" });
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
          <h1 className="text-xl font-semibold tracking-tight">Hizmetler</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isFiltered
              ? `${filteredServices.length} / ${services.length} hizmet`
              : `${services.length} hizmet`}
          </p>
        </div>
        <Button
          size="lg"
          className="h-10"
          onClick={() => router.push(`${LIST_PATH}/yeni`)}
        >
          <Plus className="size-4" />
          Yeni Hizmet
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Hizmet ara"
            className="pl-8"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Hizmet adı ara"
            type="search"
            value={search}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {STATUS_FILTERS.map(({ label, value }) => (
            <Button
              key={value}
              size="sm"
              variant={status === value ? "default" : "outline"}
              onClick={() => setStatus(value)}
              aria-pressed={status === value}
            >
              {label}
            </Button>
          ))}
        </div>
        <select
          aria-label="Kategori filtresi"
          className={selectClassName}
          onChange={(event) => setCategoryId(event.target.value)}
          value={categoryId}
        >
          <option value="">Tüm kategoriler</option>
          {categoryOptions.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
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

        {query.isSuccess && services.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
            <Briefcase className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">Henüz hizmet yok</p>
            <p className="text-sm text-muted-foreground">
              İlk hizmeti ekleyerek başlayın
            </p>
            <Button variant="outline" onClick={() => router.push(`${LIST_PATH}/yeni`)}>
              <Plus className="size-4" />
              Yeni Hizmet
            </Button>
          </div>
        )}

        {query.isSuccess &&
          services.length > 0 &&
          filteredServices.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
              <Search className="size-7 text-muted-foreground" />
              <p className="text-sm font-medium">
                Filtreye uygun hizmet bulunamadı
              </p>
              <Button variant="outline" onClick={clearFilters}>
                Filtreleri temizle
              </Button>
            </div>
          )}

        {query.isSuccess && filteredServices.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4 w-14">Görsel</TableHead>
                    <TableHead>Ad</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Durum</TableHead>
                    <TableHead>Sıra</TableHead>
                    <TableHead className="pr-4 text-right">İşlemler</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredServices.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="pl-4">
                        <ServiceAvatar service={item} />
                      </TableCell>
                      <TableCell className="font-medium">
                        {item.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.service_category?.name || "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.slug || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge active={item.is_active} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {item.sort_order}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => router.push(`${LIST_PATH}/${item.id}`)}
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
              {filteredServices.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border bg-card p-4"
                >
                  <div className="flex items-start gap-3">
                    <ServiceAvatar service={item} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {item.service_category?.name || "—"}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {item.slug || "—"}
                      </p>
                    </div>
                    <StatusBadge active={item.is_active} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Sıra: {item.sort_order}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9"
                        onClick={() => router.push(`${LIST_PATH}/${item.id}`)}
                      >
                        <Pencil className="size-3.5" />
                        Düzenle
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 text-destructive hover:text-destructive"
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 className="size-3.5" />
                        Sil
                      </Button>
                    </div>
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
            <AlertDialogTitle>Hizmeti sil</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleting?.name ?? ""}&quot; silinecek. Bu işlem geri
              alınamaz.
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