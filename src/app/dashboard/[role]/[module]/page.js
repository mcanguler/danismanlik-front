"use client";

import { useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { RequireRole } from "@/components/require-role";
import { findModule, ROLE_SLUGS } from "@/lib/nav";
import { roleHomePath } from "@/lib/auth";
import { toast } from "@/components/ui/toast";

export default function RoleModulePage() {
  const params = useParams();
  const router = useRouter();
  const role = ROLE_SLUGS[params.role];
  const moduleItem = findModule(role, params.module);
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (role && moduleItem) return;
    // Olmayan bir panel adresinde kullanıcı sessizce panoya atılmasın:
    // yönlendirmeyle birlikte kısa bir uyarı gösterilir (tek sefer).
    if (!notifiedRef.current) {
      notifiedRef.current = true;
      toast.add({
        title: "Aradığınız sayfa bulunamadı",
        description: "Panoya yönlendirildiniz.",
        type: "warning",
      });
    }
    router.replace(role ? roleHomePath(role) : "/dashboard");
  }, [role, moduleItem, router]);

  if (!role || !moduleItem) return null;

  return (
    <RequireRole role={role}>
      <div className="w-full flex-1 px-4 py-6">
        <h1 className="text-xl font-semibold tracking-tight">{moduleItem.label}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bu modül yakında kullanıma açılacak.
        </p>
      </div>
    </RequireRole>
  );
}
