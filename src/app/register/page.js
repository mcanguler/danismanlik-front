"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { FullPageSpinner } from "@/components/require-auth";
import { marketingNavLinks } from "@/lib/marketing-nav";
import { roleHomePath, sanitizeRedirect } from "@/lib/auth";
import { useAuth } from "@/lib/auth-hooks";

// P06-B04: `?redirect=` istemci gezinmesinde de doğru okunsun diye
// useSearchParams kullanılır (window.location ilk render'da eski adresi
// gösterebiliyordu). useSearchParams için Suspense sınırı gerekir.
export default function RegisterPage() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <RegisterPageContent />
    </Suspense>
  );
}

function RegisterPageContent() {
  const { status, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = sanitizeRedirect(searchParams.get("redirect"));

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(redirect ?? roleHomePath(user?.role));
    }
  }, [status, user, router, redirect]);

  if (status === "loading") return <FullPageSpinner />;
  if (status === "authenticated") return null;

  return (
    <div className="theme-velvet bg-canvas-cream min-h-dvh flex flex-col">
      <SiteHeader links={marketingNavLinks("/register")} />
      <main className="w-full pt-28 flex-1">
        <div className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6 sm:py-16">
          <RegisterForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
