"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IMAGE_UPLOAD_ACCEPT, imageFileError } from "@/lib/image-upload";
import { cn } from "@/lib/utils";

export function ImageUploadField({
  existingUrl = "",
  removed = false,
  onSelect,
  onClearSelection,
  onRemoveExisting,
  onUndoRemoveExisting,
  error,
  disabled = false,
  id = "image",
  // "row": kompakt yatay satır (varsayılan). "cover": büyük kare önizleme,
  // dar kolonlar ve kapak görselleri için dikey düzen.
  variant = "row",
  // Önerilen ölçü/oran metni (ör. "Önerilen: 1200×900 px (4:3)").
  hint,
  // Önizleme oranı (CSS aspect-ratio, ör. "4 / 3"). Verilmezse kare.
  aspect,
}) {
  const inputRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const [dragging, setDragging] = useState(false);
  // Seçim anında oluşan hata alanın kendi durumunda tutulur; böylece form
  // yeniden çizilmeyi beklemeden hemen görünür.
  const [selectError, setSelectError] = useState(null);
  // Geçerli bir dosya seçildiğinde o anki dış hata gizlenir (yeni bir dış
  // hata gelirse yeniden görünür).
  const [dismissedError, setDismissedError] = useState(null);
  const shownError =
    selectError || (error && error !== dismissedError ? error : null);

  // P16-B01: geçersiz dosya seçildiğinde seçim temizleniyor ve form görselsiz
  // kaydediliyordu. Hata dururken bağlı formun gönderimi burada durdurulur:
  // tüm görsel alanlı formlar için tek yerden. Kullanıcı "Seçimi temizle" ile
  // hatayı kaldırınca form görselsiz (ya da mevcut görselle) gönderilebilir.
  useEffect(() => {
    if (!selectError) return undefined;
    const form = inputRef.current?.closest("form");
    if (!form) return undefined;
    const blockSubmit = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const picker = inputRef.current?.parentElement;
      picker?.scrollIntoView({ behavior: "smooth", block: "center" });
      picker?.querySelector("button")?.focus({ preventScroll: true });
    };
    form.addEventListener("submit", blockSubmit, true);
    return () => form.removeEventListener("submit", blockSubmit, true);
  }, [selectError]);

  const previewSrc = selected?.url || (removed ? "" : existingUrl);
  const hasNewFile = Boolean(selected);

  const openPicker = () => inputRef.current?.click();

  const acceptFile = (file) => {
    if (!file) return;
    // Geçersiz tür/boyut: bileşen kendisi hata gösterir (tüm formlar için).
    const builtInError = imageFileError(file);
    if (builtInError) {
      if (selected?.url) URL.revokeObjectURL(selected.url);
      setSelected(null);
      setSelectError(builtInError);
      onClearSelection?.();
      return;
    }
    const result = onSelect?.(file);
    // onSelect bir hata metni döndürürse: önceki seçim bırakılır, hata
    // hemen alanda gösterilir.
    if (typeof result === "string" && result) {
      if (selected?.url) URL.revokeObjectURL(selected.url);
      setSelected(null);
      setSelectError(result);
      return;
    }
    if (result === false) return;
    setSelectError(null);
    setDismissedError(error ?? null);
    if (selected?.url) URL.revokeObjectURL(selected.url);
    setSelected({ file, url: URL.createObjectURL(file) });
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    acceptFile(file);
  };

  const handleClearSelection = () => {
    if (selected?.url) URL.revokeObjectURL(selected.url);
    setSelected(null);
    setSelectError(null);
    onClearSelection?.();
  };

  const hintText = hint ? (
    <p className="text-xs text-muted-foreground">{hint}</p>
  ) : null;

  if (variant === "cover") {
    const dropProps = disabled
      ? {}
      : {
          onDragOver: (event) => {
            event.preventDefault();
            setDragging(true);
          },
          onDragLeave: () => setDragging(false),
          onDrop: (event) => {
            event.preventDefault();
            setDragging(false);
            acceptFile(event.dataTransfer.files?.[0]);
          },
        };

    return (
      <div className="flex flex-col gap-2">
        <input
          ref={inputRef}
          accept={IMAGE_UPLOAD_ACCEPT}
          className="hidden"
          disabled={disabled}
          id={id}
          type="file"
          onChange={handleFileChange}
        />
        {previewSrc ? (
          <div
            className={cn(
              "overflow-hidden rounded-xl border bg-muted/30 transition-shadow",
              dragging && "ring-2 ring-ring"
            )}
            {...dropProps}
          >
            <button
              aria-label="Görseli değiştir"
              className={cn(
                "group relative block w-full disabled:cursor-not-allowed",
                !aspect && "aspect-square"
              )}
              disabled={disabled}
              onClick={openPicker}
              style={aspect ? { aspectRatio: aspect } : undefined}
              type="button"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Kapak görseli önizleme"
                className="h-full w-full object-cover"
                src={previewSrc}
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <ImagePlus className="mr-1.5 size-4" />
                Değiştir
              </span>
              {hasNewFile && (
                <span className="absolute left-2 top-2 rounded-md bg-background/90 px-2 py-0.5 text-[11px] font-medium">
                  Yeni · kaydedilmedi
                </span>
              )}
            </button>
            <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
              <p className="min-w-0 truncate text-xs text-muted-foreground">
                {hasNewFile ? selected.file.name : "Mevcut görsel"}
              </p>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  className="h-7 px-2"
                  disabled={disabled}
                  onClick={openPicker}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Değiştir
                </Button>
                {hasNewFile ? (
                  <Button
                    aria-label="Seçilen görseli kaldır"
                    disabled={disabled}
                    onClick={handleClearSelection}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : (
                  onRemoveExisting && (
                    <Button
                      aria-label="Mevcut görseli kaldır"
                      className="text-destructive hover:text-destructive"
                      disabled={disabled}
                      onClick={onRemoveExisting}
                      size="icon-xs"
                      type="button"
                      variant="ghost"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )
                )}
              </div>
            </div>
          </div>
        ) : (
          <button
            className={cn(
              "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input px-4 text-center transition-colors hover:border-ring/60 hover:bg-accent/40 disabled:cursor-not-allowed disabled:opacity-50",
              !aspect && "aspect-square",
              dragging && "border-ring bg-accent/40"
            )}
            disabled={disabled}
            onClick={openPicker}
            style={aspect ? { aspectRatio: aspect } : undefined}
            type="button"
            {...dropProps}
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-muted">
              <ImagePlus className="size-5 text-muted-foreground" />
            </span>
            <span className="text-sm font-medium">Kapak görseli seç</span>
            <span className="text-xs text-muted-foreground">
              veya sürükleyip bırakın
            </span>
            <span className="text-[11px] text-muted-foreground">
              JPG, PNG, WEBP · en fazla 2 MB
            </span>
          </button>
        )}
        {removed && !hasNewFile && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <span>Mevcut görsel kaydedildiğinde kaldırılacak</span>
            {onUndoRemoveExisting && (
              <button
                className="inline-flex shrink-0 items-center gap-1 font-medium underline-offset-2 hover:underline"
                disabled={disabled}
                onClick={onUndoRemoveExisting}
                type="button"
              >
                <Undo2 className="size-3.5" />
                Geri al
              </button>
            )}
          </div>
        )}
        {hintText}
        {shownError && (
          <p className="text-xs text-destructive" role="alert">
            {shownError}
            {selectError && " Geçerli bir dosya seçin ya da seçimi temizleyin; bu hata dururken kaydedilmez."}
            {selectError && (
              <button
                className="ml-2 font-medium underline underline-offset-2"
                disabled={disabled}
                onClick={handleClearSelection}
                type="button"
              >
                Seçimi temizle
              </button>
            )}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        accept={IMAGE_UPLOAD_ACCEPT}
        className="hidden"
        disabled={disabled}
        id={id}
        type="file"
        onChange={handleFileChange}
      />
      {previewSrc ? (
        <div className="flex items-center gap-3 rounded-lg border border-input p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Görsel önizleme"
            className={cn(
              "shrink-0 rounded-md border border-border object-cover",
              aspect ? "h-20 w-auto" : "size-16"
            )}
            src={previewSrc}
            style={aspect ? { aspectRatio: aspect } : undefined}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {hasNewFile ? selected.file.name : "Mevcut görsel"}
            </p>
            <p className="text-xs text-muted-foreground">
              JPG, JPEG, PNG veya WEBP · en fazla 2 MB
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8"
              disabled={disabled}
              onClick={openPicker}
            >
              <ImagePlus className="size-4" />
              Değiştir
            </Button>
            {hasNewFile ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={disabled}
                onClick={handleClearSelection}
                aria-label="Seçilen görseli kaldır"
              >
                <Trash2 className="size-4" />
              </Button>
            ) : removed ? (
              onUndoRemoveExisting && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={disabled}
                  onClick={onUndoRemoveExisting}
                >
                  <Undo2 className="size-4" />
                  Geri Al
                </Button>
              )
            ) : (
              onRemoveExisting && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  disabled={disabled}
                  onClick={onRemoveExisting}
                  aria-label="Mevcut görseli kaldır"
                >
                  <Trash2 className="size-4" />
                </Button>
              )
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-input px-4 py-6 text-sm text-muted-foreground transition-colors hover:bg-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={disabled}
          onClick={openPicker}
        >
          <ImagePlus className="size-5" />
          <span className="font-medium text-foreground">Görsel Seç</span>
          <span className="text-xs">JPG, JPEG, PNG veya WEBP · en fazla 2 MB</span>
        </button>
      )}
      {removed && !hasNewFile && (
        <p className="text-xs text-amber-600">
          Mevcut görsel kaydedildiğinde kaldırılacak
        </p>
      )}
      {hintText}
      {shownError && (
        <p className="text-xs text-destructive" role="alert">
          {shownError}
          {selectError && " Geçerli bir dosya seçin ya da seçimi temizleyin; bu hata dururken kaydedilmez."}
          {selectError && (
            <button
              className="ml-2 font-medium underline underline-offset-2"
              disabled={disabled}
              onClick={handleClearSelection}
              type="button"
            >
              Seçimi temizle
            </button>
          )}
        </p>
      )}
    </div>
  );
}
