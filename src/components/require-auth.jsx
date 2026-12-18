"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/lib/auth-hooks";
import { unauthenticatedRedirectPath } from "@/lib/auth";

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

export function RequireAuth({ children }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status !== "unauthenticated") return;
    // Kendi çıkışında dönüş adresi eklenmez (/login), aksi hâlde korunur.
    router.replace(unauthenticatedRedirectPath());
  }, [status, router]);

  if (status === "loading") return <FullPageSpinner />;
  if (status === "unauthenticated") return null;

  return children;
}
