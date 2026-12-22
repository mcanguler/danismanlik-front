"use client";

import { useCallback } from "react";

/**
 * P17-B01: Ekranın altına sabitlenen öğeler (mobil ödeme çubuğu, çerez
 * bildirimi) birbirini örtmesin diye yüksekliklerini kök elemana CSS
 * değişkeni olarak yazar. Diğer sabit öğeler `bottom` değerini bu
 * değişkenlerle hesaplar:
 *   --bottom-bar-h     sayfanın sabit alt çubuğu (ör. sepetteki "Güvenle Öde")
 *   --cookie-banner-h  çerez bildirimi
 * Öğe gizliyse (display:none, ör. lg:hidden) yükseklik 0 yazılır.
 */
export function useBottomOffsetVar(name) {
  return useCallback(
    (node) => {
      if (!node || typeof ResizeObserver === "undefined") return undefined;
      const root = document.documentElement;
      const write = () =>
        root.style.setProperty(name, `${Math.ceil(node.offsetHeight)}px`);
      write();
      const observer = new ResizeObserver(write);
      observer.observe(node);
      window.addEventListener("resize", write);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", write);
        root.style.removeProperty(name);
      };
    },
    [name],
  );
}
