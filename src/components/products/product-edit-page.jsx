"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getQueryErrorMessage } from "@/lib/query-errors";
import { useAdminProductQuery } from "@/lib/products";
import { ProductEditor } from "@/components/products/product-editor";

export function ProductEditPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const query = useAdminProductQuery(id);
  const product = query.data;
  const loaded = Boolean(product);

  // Oluşturma sonrası "#secenekler" gibi bir bölüme yönlendirildiyse veri
  // yüklendikten sonra o bölüme kaydır.
  useEffect(() => {
    if (!loaded || typeof window === "undefined" || !window.location.hash) return;
    const target = document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loaded]);

  if (query.isPending) {
    return (
      <div className="w-full flex-1 px-4 py-6">
        <div className="flex justify-center py-16">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (query.isError || !product) {
    return (
      <div className="w-full flex-1 px-4 py-6">
        <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-14 text-center">
          <CircleAlert className="size-8 text-muted-foreground" />
          <p className="text-sm font-medium">Ürün yüklenemedi</p>
          <p className="text-sm text-muted-foreground">
            {getQueryErrorMessage(query.error)}
          </p>
          <Button render={<Link href="/dashboard/admin/urunler" />} variant="outline">
            Ürünlere Dön
          </Button>
        </div>
      </div>
    );
  }

  // Ürün değişince (ör. tip değişimi sonrası) düzenleyici yeni veriyle kurulur.
  return <ProductEditor key={product.id} product={product} />;
}
