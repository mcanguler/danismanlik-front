/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, Maximize2, Package, X } from "lucide-react";
import { cn } from "@/lib/utils";

function buildImages(product) {
  const list = [];
  const seen = new Set();
  const push = (src, key) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    list.push({ key, src });
  };
  push(product.thumbnail, "thumbnail");
  [...(product.gallery ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .forEach((image, index) => push(image.image, image.id ?? `g-${index}`));
  return list;
}

function Lightbox({ images, index, onIndexChange, open, onOpenChange, title }) {
  const count = images.length;
  const hasMany = count > 1;
  const touchStartX = useRef(null);
  const thumbRefs = useRef([]);

  const go = (step) => onIndexChange((index + step + count) % count);

  useEffect(() => {
    if (!open || !hasMany) return undefined;
    const onKey = (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        onIndexChange((index + 1) % count);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onIndexChange((index - 1 + count) % count);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hasMany, index, count, onIndexChange]);

  useEffect(() => {
    if (!open) return;
    thumbRefs.current[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [open, index]);

  const current = images[index];

  return (
    <DialogPrimitive.Root onOpenChange={onOpenChange} open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          className="fixed inset-0 z-50 flex flex-col outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"
        >
          <DialogPrimitive.Title className="sr-only">{title} görselleri</DialogPrimitive.Title>

          <div className="flex items-center justify-between px-4 py-3 text-white sm:px-6">
            <span className="font-label-md text-label-md tabular-nums text-white/80" aria-live="polite">
              {index + 1} / {count}
            </span>
            <DialogPrimitive.Close
              aria-label="Kapat"
              className="flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20"
            onClick={(event) => {
              if (event.target === event.currentTarget) onOpenChange(false);
            }}
            onTouchEnd={(event) => {
              if (touchStartX.current == null || !hasMany) return;
              const delta = event.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(delta) > 50) go(delta < 0 ? 1 : -1);
            }}
            onTouchStart={(event) => {
              touchStartX.current = event.touches[0].clientX;
            }}
          >
            {current && (
              <img
                alt={`${title} - görsel ${index + 1}`}
                className="max-h-full max-w-full select-none rounded-lg object-contain shadow-2xl"
                draggable={false}
                key={current.key}
                src={current.src}
              />
            )}

            {hasMany && (
              <>
                <button
                  aria-label="Önceki görsel"
                  className="absolute left-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white sm:left-6"
                  onClick={() => go(-1)}
                  type="button"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  aria-label="Sonraki görsel"
                  className="absolute right-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white sm:right-6"
                  onClick={() => go(1)}
                  type="button"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>

          {hasMany && (
            <div className="flex justify-center px-4 py-4">
              <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
                {images.map((image, i) => (
                  <button
                    aria-current={i === index}
                    aria-label={`${product.title} görsel ${i + 1}`}
                    className={cn(
                      "size-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                      i === index
                        ? "border-white opacity-100"
                        : "border-transparent opacity-50 hover:opacity-90"
                    )}
                    key={image.key}
                    onClick={() => onIndexChange(i)}
                    ref={(el) => {
                      thumbRefs.current[i] = el;
                    }}
                    type="button"
                  >
                    <img alt="" className="h-full w-full object-cover" src={image.src} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ProductImageGallery({ product }) {
  const images = useMemo(() => buildImages(product), [product]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const safeActive = active < images.length ? active : 0;
  const current = images[safeActive];

  if (images.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-3xl border border-border-delicate bg-blush-surface text-primary-container">
        <Package className="size-12" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        aria-label="Görseli büyüt"
        className="group relative block cursor-zoom-in overflow-hidden rounded-3xl border border-border-delicate bg-surface-container-highest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onClick={() => setOpen(true)}
        type="button"
      >
        <img
          alt={
            images.length > 1
              ? `${product.title} – görsel ${safeActive + 1}/${images.length}`
              : product.title
          }
          className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          key={current.key}
          src={current.src}
        />
        <span className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-canvas-pure/90 px-3 py-1.5 font-label-sm text-label-sm font-semibold text-primary shadow-sm backdrop-blur transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          <Maximize2 className="size-3.5" />
          Büyüt
        </span>
      </button>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((image, i) => (
            <button
              aria-current={i === safeActive}
              aria-label={`Görsel ${i + 1}`}
              className={cn(
                "overflow-hidden rounded-xl border-2 bg-surface-container-highest transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                i === safeActive
                  ? "border-primary"
                  : "border-border-delicate opacity-70 hover:opacity-100"
              )}
              key={image.key}
              onClick={() => setActive(i)}
              type="button"
            >
              <img
                alt=""
                className="aspect-square w-full object-cover"
                loading="lazy"
                src={image.src}
              />
            </button>
          ))}
        </div>
      )}

      <Lightbox
        images={images}
        index={safeActive}
        onIndexChange={setActive}
        onOpenChange={setOpen}
        open={open}
        title={product.title}
      />
    </div>
  );
}
