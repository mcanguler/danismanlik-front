/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { IMAGE_ALLOWED_MIME_TYPES, IMAGE_MAX_SIZE_BYTES } from "@/lib/image-upload";

/**
 * Ürün henüz oluşturulmadan galeri görsellerini seçme/sıralama alanı.
 * Dosyalar ürün kaydedildikten sonra bu sırayla yüklenir.
 */
export function ProductStagedGallery({ files, onChange, disabled = false }) {
  const inputRef = useRef(null);
  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files]
  );

  useEffect(
    () => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)),
    [previews]
  );

  const addFiles = (event) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    const valid = [];
    for (const file of picked) {
      if (!IMAGE_ALLOWED_MIME_TYPES.includes(file.type) || file.size > IMAGE_MAX_SIZE_BYTES) {
        toast.add({
          title: "Görsel eklenemedi",
          description: `${file.name}: Sadece JPG, JPEG, PNG ve WEBP formatları, en fazla 2 MB desteklenir`,
          type: "error",
        });
        continue;
      }
      valid.push(file);
    }
    if (valid.length > 0) onChange([...files, ...valid]);
  };

  const move = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <input
        accept="image/jpeg,image/png,image/webp,image/jpg"
        className="hidden"
        multiple
        onChange={addFiles}
        ref={inputRef}
        type="file"
      />
      {files.length === 0 ? (
        <button
          className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-8 text-center transition-colors hover:bg-muted/50 disabled:opacity-50"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          <ImagePlus className="size-6 text-muted-foreground" />
          <span className="text-sm font-medium">Galeri görseli ekle</span>
          <span className="text-xs text-muted-foreground">
            JPG, PNG, WEBP · En fazla 2 MB · Birden fazla seçebilirsiniz
          </span>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {previews.map(({ file, url }, index) => (
            <div className="group relative overflow-hidden rounded-xl border bg-muted" key={url}>
              <img alt={file.name} className="aspect-square w-full object-cover" src={url} />
              <span className="absolute left-1.5 top-1.5 rounded-md bg-background/90 px-1.5 text-[11px] font-medium">
                {index + 1}
              </span>
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-background/90 p-1">
                <div className="flex">
                  <Button
                    aria-label="Sola taşı"
                    disabled={disabled || index === 0}
                    onClick={() => move(index, -1)}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowLeft className="size-3.5" />
                  </Button>
                  <Button
                    aria-label="Sağa taşı"
                    disabled={disabled || index === files.length - 1}
                    onClick={() => move(index, 1)}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
                <Button
                  aria-label="Kaldır"
                  className="text-destructive hover:text-destructive"
                  disabled={disabled}
                  onClick={() => onChange(files.filter((_, i) => i !== index))}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
          <button
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-muted-foreground transition-colors hover:bg-muted/50 disabled:opacity-50"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            <ImagePlus className="size-5" />
            <span className="text-xs">Ekle</span>
          </button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Görseller ürün kaydedildiğinde bu sırayla yüklenir.
      </p>
    </div>
  );
}
