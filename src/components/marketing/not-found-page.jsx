"use client";

import Link from "next/link";
import { ArrowRight, Compass, House } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { marketingNavLinks } from "@/lib/marketing-nav";

/** Ziyaretçi sitesinin Türkçe 404 sayfası (app/not-found.js tarafından kullanılır). */
export function NotFoundPage() {
  return (
    <div className="theme-velvet bg-canvas-cream font-body-md text-on-surface">
      <SiteHeader links={marketingNavLinks()} />
      <main className="w-full pt-28 bg-canvas-cream">
        <div className="relative w-full overflow-hidden">
          <div className="absolute -top-32 right-1/4 w-96 h-96 bg-primary-fixed/20 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-[720px] mx-auto px-4 sm:px-6 pt-12 pb-24 relative">
            <section className="flex flex-col items-center gap-5 rounded-3xl border border-border-delicate bg-canvas-pure px-6 py-14 sm:py-16 text-center shadow-[0_16px_40px_-8px_rgba(92,29,36,0.06),0_4px_20px_-4px_rgba(212,175,55,0.05)]">
              <div className="w-14 h-14 rounded-full bg-blush-surface text-primary-container flex items-center justify-center">
                <Compass className="size-7" />
              </div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">
                Hata 404
              </span>
              <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
                Sayfa bulunamadı
              </h1>
              <p className="max-w-md font-body-lg text-body-lg leading-relaxed text-on-surface-variant">
                Aradığınız sayfa taşınmış, kaldırılmış ya da hiç var olmamış
                olabilir. Adresi kontrol edebilir veya aşağıdaki bağlantılarla
                devam edebilirsiniz.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary-container text-on-primary font-label-md text-label-md shadow-md hover:bg-burgundy-light transition-all"
                  href="/"
                >
                  <House className="size-4" />
                  Ana sayfaya dön
                </Link>
                <Link
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-blush-surface text-primary-container font-label-md text-label-md hover:bg-blush-hover transition-all"
                  href="/hizmetler"
                >
                  Hizmetler
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
