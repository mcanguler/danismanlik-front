"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Check,
  ImagePlus,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { isApiError } from "@/lib/query-errors";
import { toast } from "@/components/ui/toast";
import { IMAGE_ALLOWED_MIME_TYPES, IMAGE_MAX_SIZE_BYTES } from "@/lib/image-upload";
import {
  useAddConsultantCertificate,
  useDeleteConsultantCertificate,
  useUpdateConsultantCertificate,
} from "@/lib/consultants";

function getErrorMessage(error) {
  if (isApiError(error)) {
    const imageErrors = error.errors?.image;
    if (Array.isArray(imageErrors) && imageErrors.length > 0) {
      return imageErrors[0];
    }
    if (typeof imageErrors === "string") return imageErrors;
    return error.message || "Beklenmeyen bir hata oluştu";
  }
  return "Beklenmeyen bir hata oluştu";
}

const CERTIFICATE_TITLE_MAX = 255;

function certificateLabel(certificate, index) {
  const title = certificate.title?.trim();
  return title || `Sertifika ${index + 1}`;
}

function CertificateCard({
  certificate,
  index,
  total,
  busy,
  onMove,
  onDelete,
  onSaveTitle,
}) {
  const savedTitle = certificate.title ?? "";
  const [draft, setDraft] = useState(savedTitle);
  const [saving, setSaving] = useState(false);
  const dirty = draft.trim() !== savedTitle.trim();
  const label = certificateLabel(certificate, index);

  const saveTitle = async () => {
    if (!dirty || busy || saving) return;
    setSaving(true);
    try {
      await onSaveTitle(certificate, draft.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <div className="aspect-3/4 w-full bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={`Sertifika #${index + 1}${certificate.title ? ` – ${certificate.title}` : ""}`}
          className="h-full w-full object-cover"
          src={certificate.src}
        />
      </div>
      <div className="flex flex-col gap-1.5 p-2">
        <p className="truncate text-xs font-medium" title={label}>
          {label}
        </p>
        <div className="flex items-center gap-1">
          <Input
            aria-label={`${label} başlığı`}
            className="h-7 px-2 text-xs md:text-xs"
            disabled={busy || saving}
            maxLength={CERTIFICATE_TITLE_MAX}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                saveTitle();
              }
            }}
            placeholder="Başlık ekleyin"
            type="text"
            value={draft}
          />
          <Button
            aria-label={`${label} başlığını kaydet`}
            disabled={!dirty || busy || saving}
            onClick={saveTitle}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            {saving ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
          </Button>
        </div>
        <div className="flex items-center justify-end gap-0.5">
          <Button
            aria-label="Yukarı taşı"
            disabled={index === 0 || busy}
            onClick={() => onMove(certificate, "up")}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <ArrowUp className="size-3.5" />
          </Button>
          <Button
            aria-label="Aşağı taşı"
            disabled={index === total - 1 || busy}
            onClick={() => onMove(certificate, "down")}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <ArrowDown className="size-3.5" />
          </Button>
          <Button
            aria-label="Sertifikayı sil"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() => onDelete(certificate)}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function sortByOrder(items) {
  return [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

export function ConsultantCertificatesManager({ consultant }) {
  const inputRef = useRef(null);
  const [deleting, setDeleting] = useState(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [reordering, setReordering] = useState(false);

  const addCertificate = useAddConsultantCertificate(consultant.id);
  const updateCertificate = useUpdateConsultantCertificate();
  const deleteCertificate = useDeleteConsultantCertificate();

  const certificates = sortByOrder(consultant.certificates ?? []);
  const busy =
    reordering ||
    addCertificate.isPending ||
    updateCertificate.isPending ||
    deleteCertificate.isPending ||
    uploadingCount > 0;

  const moveCertificate = async (certificate, direction) => {
    if (busy) return;
    const index = certificates.findIndex((item) => item.id === certificate.id);
    if (index < 0) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= certificates.length) return;

    const next = [...certificates];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);

    const updates = next
      .map((item, position) => ({ item, position }))
      .filter(({ item, position }) => (item.sort_order ?? 0) !== position)
      .map(({ item, position }) => ({
        id: item.id,
        payload: { sort_order: position },
      }));

    setReordering(true);
    try {
      for (const update of updates) {
        await updateCertificate.mutateAsync(update);
      }
    } catch (error) {
      toast.add({
        title: "Sıralama güncellenemedi",
        description: getErrorMessage(error),
        type: "error",
      });
    } finally {
      setReordering(false);
    }
  };

  const saveTitle = async (certificate, title) => {
    try {
      await updateCertificate.mutateAsync({
        id: certificate.id,
        // Güncelleme ucu sort_order'ı zorunlu tutuyor; mevcut değer korunur.
        payload: { title, sort_order: certificate.sort_order ?? 0 },
      });
      toast.add({ title: "Sertifika başlığı kaydedildi", type: "success" });
    } catch (error) {
      toast.add({
        title: "Başlık kaydedilemedi",
        description: getErrorMessage(error),
        type: "error",
      });
    }
  };

  const handleFilesChange = async (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const invalidFile = files.find(
      (file) =>
        !IMAGE_ALLOWED_MIME_TYPES.includes(file.type) ||
        file.size > IMAGE_MAX_SIZE_BYTES
    );
    if (invalidFile) {
      toast.add({
        title: "Sertifika eklenemedi",
        description: `${invalidFile.name}: Sadece JPG, JPEG, PNG ve WEBP formatları, en fazla 2 MB desteklenir`,
        type: "error",
      });
      return;
    }

    setUploadingCount(files.length);

    await Promise.all(
      files.map(async (file) => {
        const formData = new FormData();
        formData.append("image", file);
        try {
          await addCertificate.mutateAsync(formData);
          toast.add({
            title: "Sertifika yüklendi",
            description: file.name,
            type: "success",
          });
        } catch (error) {
          toast.add({
            title: "Sertifika yüklenemedi",
            description: getErrorMessage(error),
            type: "error",
          });
        } finally {
          setUploadingCount((count) => Math.max(0, count - 1));
        }
      })
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="h-9"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          {uploadingCount > 0 ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          {uploadingCount > 0
            ? `Yükleniyor (${uploadingCount})...`
            : "Sertifika Ekle"}
        </Button>
        <p className="text-xs text-muted-foreground">
          JPG, JPEG, PNG, WEBP · En fazla 2 MB · Birden fazla dosya
          seçebilirsiniz
        </p>
      </div>
      <input
        accept="image/jpeg,image/png,image/webp,image/jpg"
        className="hidden"
        multiple
        ref={inputRef}
        type="file"
        onChange={handleFilesChange}
      />

      {certificates.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-10 text-center">
          <BadgeCheck className="size-7 text-muted-foreground" />
          <p className="text-sm font-medium">Henüz sertifika yok</p>
          <p className="text-sm text-muted-foreground">
            Danışmanın sertifika ve belgelerini yükleyin
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {certificates.map((certificate, index) => (
            <CertificateCard
              busy={busy}
              certificate={certificate}
              index={index}
              key={`${certificate.id}:${certificate.title ?? ""}`}
              onDelete={setDeleting}
              onMove={moveCertificate}
              onSaveTitle={saveTitle}
              total={certificates.length}
            />
          ))}
        </div>
      )}

      <AlertDialog
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        open={Boolean(deleting)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sertifikayı sil</AlertDialogTitle>
            <AlertDialogDescription>
              Seçilen sertifika görseli kalıcı olarak silinecek. Bu işlem geri
              alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-10">Vazgeç</AlertDialogCancel>
            <AlertDialogAction
              className="h-10"
              disabled={deleteCertificate.isPending}
              onClick={() => {
                if (!deleting) return;
                deleteCertificate.mutate(deleting.id, {
                  onSuccess: () => {
                    toast.add({
                      title: "Sertifika silindi",
                      type: "success",
                    });
                    setDeleting(null);
                  },
                  onError: (error) => {
                    toast.add({
                      title: "Sertifika silinemedi",
                      description: getErrorMessage(error),
                      type: "error",
                    });
                    setDeleting(null);
                  },
                });
              }}
              variant="destructive"
            >
              {deleteCertificate.isPending && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              {deleteCertificate.isPending ? "Siliniyor..." : "Sil"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
