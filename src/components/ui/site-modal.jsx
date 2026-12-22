"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Müşteri / site tarafının modalı.
 *
 * - Mobilde alttan açılan tam genişlik panel (bottom sheet), masaüstünde
 *   ortalanmış geniş pencere.
 * - Başlık ve alt buton alanı sabit, içerik kendi içinde kayar; uzun
 *   sözleşme metinleri ve formlar ekranı taşırmaz.
 * - Portal `body`'ye açıldığı için site renk teması (`theme-velvet`) modalın
 *   kendisine uygulanır; böylece sayfadaki tasarımla aynı görünür.
 */

const SIZE_CLASSES = {
  sm: "sm:max-w-md",
  md: "sm:max-w-xl",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-3xl",
};

export const siteModalPrimaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-label-lg text-label-lg font-semibold text-on-primary shadow-md transition-colors hover:bg-burgundy-light disabled:pointer-events-none disabled:opacity-60";

export const siteModalSecondaryButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border-delicate bg-canvas-pure px-6 font-label-lg text-label-lg font-semibold text-primary transition-colors hover:bg-blush-surface disabled:pointer-events-none disabled:opacity-60";

export const siteModalDangerButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-destructive px-6 font-label-lg text-label-lg font-semibold text-white shadow-md transition-colors hover:bg-destructive/90 disabled:pointer-events-none disabled:opacity-60";

export function SiteModal({
  open,
  onOpenChange,
  title,
  description,
  icon: Icon,
  size = "md",
  footer,
  children,
  bodyClassName,
  dismissible = true,
}) {
  return (
    <DialogPrimitive.Root
      onOpenChange={(next) => {
        if (!next && !dismissible) return;
        onOpenChange?.(next);
      }}
      open={open}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-primary/30 backdrop-blur-[2px] duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          className={cn(
            "theme-velvet fixed z-50 flex flex-col bg-canvas-pure font-body-md text-on-surface shadow-[0_-8px_40px_rgba(64,7,16,0.18)] outline-none",
            // Mobil: alttan panel
            "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-3xl",
            "duration-300 data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom",
            // Masaüstü: ortada pencere
            "sm:inset-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:w-[calc(100%-3rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:shadow-[0_24px_60px_rgba(64,7,16,0.22)]",
            "sm:data-open:slide-in-from-bottom-0 sm:data-open:zoom-in-95 sm:data-open:fade-in-0 sm:data-closed:slide-out-to-bottom-0 sm:data-closed:zoom-out-95 sm:data-closed:fade-out-0",
            SIZE_CLASSES[size] ?? SIZE_CLASSES.md
          )}
        >
          {/* Mobil tutamaç */}
          <div aria-hidden className="flex justify-center pt-3 sm:hidden">
            <span className="h-1.5 w-12 rounded-full bg-surface-container-high" />
          </div>

          <div
            className={cn(
              "flex shrink-0 items-start gap-4 px-5 pb-4 pt-3 sm:px-7 sm:pt-6",
              children != null && children !== false && "border-b border-border-delicate"
            )}
          >
            {Icon && (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blush-surface">
                <Icon className="size-5 text-accent-gold" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="font-title-lg text-title-lg font-semibold text-primary">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            {dismissible && (
              <DialogPrimitive.Close
                aria-label="Kapat"
                className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-blush-surface hover:text-primary"
              >
                <X className="size-5" />
              </DialogPrimitive.Close>
            )}
          </div>

          {children != null && children !== false && (
            <div
              className={cn(
                "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6",
                bodyClassName
              )}
            >
              {children}
            </div>
          )}

          {footer && (
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border-delicate bg-canvas-cream/60 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:justify-end sm:rounded-b-3xl sm:px-7 sm:pb-5 [&>*]:w-full sm:[&>*]:w-auto">
              {footer}
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Onay penceresi (silme, iptal, satın alma onayı). */
export function SiteConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  icon,
  confirmLabel = "Onayla",
  pendingLabel,
  cancelLabel = "Vazgeç",
  onConfirm,
  pending = false,
  danger = false,
  confirmDisabled = false,
  children,
}) {
  return (
    <SiteModal
      description={description}
      dismissible={!pending}
      footer={
        <>
          <button
            className={siteModalSecondaryButton}
            disabled={pending}
            onClick={() => onOpenChange(false)}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className={danger ? siteModalDangerButton : siteModalPrimaryButton}
            disabled={pending || confirmDisabled}
            onClick={onConfirm}
            type="button"
          >
            {pending && <LoaderCircle className="size-4 animate-spin" />}
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </button>
        </>
      }
      icon={icon}
      onOpenChange={onOpenChange}
      open={open}
      size="sm"
      title={title}
    >
      {children}
    </SiteModal>
  );
}
