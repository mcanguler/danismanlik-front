"use client";

import { useParams } from "next/navigation";
import { RequireRole } from "@/components/require-role";
import { CustomerDetailPage } from "@/components/customers/customer-detail-page";

export default function AdminCustomerDetailPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  return (
    <RequireRole role="ADMIN">
      <CustomerDetailPage id={id} />
    </RequireRole>
  );
}
