"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";

import { useBottomOffsetVar } from "@/lib/bottom-offset";

/**
 * P14-B06: Çerez / KVKK bildirimi.
 *
 * Site şu an yalnız zorunlu çerez ve yerel depolama kullanıyor (oturum,
 * sepet). Ziyaretçinin seçimi `cookie-consent` anahtarında saklanır
 * ("accepted" | "rejected"); ileride analiz/pazarlama çerezi eklenirse
 * yalnız "accepted" iken yüklenmelidir (bkz. hasCookieConsent).
 */
const STORAGE_KEY = "cookie-consent";
const CHANGE_EVENT = "cookie-consent-change";

function readConsent() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function saveConsent(value) {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Depolama kapalıysa seçim yalnız bu sayfa için geçerli kalır.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Analiz/pazarlama çerezi yüklemeden önce çağrılmalı. */
export function hasCookieConsent() {
  return typeof window !== "undefined" && readConsent() === "accepted";
}

export function CookieConsent() {
  // Sunucuda "unknown": bildirim yalnız tarayıcıda, seçim yapılmamışsa çıkar.
  const consent = useSyncExternalStore(subscribe, readConsent, () => "unknown");
  const bannerRef = useBottomOffsetVar("--cookie-banner-h");

  if (consent !== null) return null;

  return (
    <div
      aria-label="Çerez bildirimi"
      ref={bannerRef}
      // Sayfada sabit alt çubuk varsa (sepetteki ödeme çubuğu) onun üstünde durur.
      className="fixed inset-x-3 bottom-[calc(var(--bottom-bar-h,0px)+0.75rem)] z-60 mx-auto max-w-3xl rounded-2xl bg-canvas-pure p-3 shadow-[0_24px_48px_rgba(92,29,36,0.18)] ring-1 ring-border-delicate sm:p-5"
      role="region"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex flex-1 gap-3">
          <Cookie className="mt-0.5 size-5 shrink-0 text-primary-container" />
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Sitemizde, oturumunuzun ve sepetinizin çalışması için zorunlu
            çerezler kullanıyoruz. Ayrıntılar için{" "}
            <Link
              className="font-semibold text-primary-container underline underline-offset-2"
              href="/kvkk-aydinlatma-metni"
            >
              KVKK Aydınlatma Metni
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            className="min-h-11 flex-1 rounded-full px-5 py-2 sm:flex-none font-label-md text-label-md text-primary-container ring-1 ring-border-delicate transition-colors hover:bg-blush-surface"
            onClick={() => saveConsent("rejected")}
            type="button"
          >
            Reddet
          </button>
          <button
            className="min-h-11 flex-1 rounded-full bg-primary-container px-5 py-2 sm:flex-none font-label-md text-label-md text-white transition-colors hover:bg-burgundy-light"
            onClick={() => saveConsent("accepted")}
            type="button"
          >
            Kabul et
          </button>
        </div>
      </div>
    </div>
  );
}
