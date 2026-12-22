"use client";

import { use } from "react";
import { RequireRole } from "@/components/require-role";
import { AdminOrderCreate } from "@/components/payments/admin-order-create";

export default function AdminNewOrderPage({ searchParams }) {
  // P11-B10: müşteri detayındaki "Sipariş oluştur" kısayolu ?customer=ID ile açar.
  const { customer } = use(searchParams);
  const initialCustomerId = Number(Array.isArray(customer) ? customer[0] : customer);

  return (
    <RequireRole role="ADMIN">
      <AdminOrderCreate
        initialCustomerId={
          Number.isInteger(initialCustomerId) && initialCustomerId > 0
            ? initialCustomerId
            : null
        }
      />
    </RequireRole>
  );
}
