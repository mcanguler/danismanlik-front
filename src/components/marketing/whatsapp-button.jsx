"use client";

import { MessageCircle } from "lucide-react";
import { useContactInfo } from "@/lib/contact";

/** P14-B11: Ziyaretçi sayfalarında sağ altta sabit WhatsApp düğmesi. */
export function WhatsAppButton() {
  const { whatsappUrl } = useContactInfo();

  if (!whatsappUrl || whatsappUrl === "#") return null;

  return (
    <a
      aria-label="WhatsApp ile yazın"
      className="fixed right-4 bottom-[calc(var(--bottom-bar-h,0px)+var(--cookie-banner-h,0px)+1rem)] z-40 flex size-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_28px_rgba(0,0,0,0.18)] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
      href={whatsappUrl}
      rel="noopener noreferrer"
      target="_blank"
    >
      <MessageCircle className="size-6" />
    </a>
  );
}
