"use client";

import { useEffect, useRef, useState } from "react";

function readParams(defaults) {
  const values = { ...defaults };
  if (typeof window === "undefined") return values;
  const params = new URLSearchParams(window.location.search);
  for (const key of Object.keys(defaults)) {
    const raw = params.get(key);
    if (raw === null) continue;
    values[key] = typeof defaults[key] === "number" ? Number(raw) || defaults[key] : raw;
  }
  return values;
}

/**
 * Liste filtrelerini URL sorgu parametreleriyle eşler.
 * - İlk değerler URL'den okunur (paylaşılabilir/yer imi eklenebilir bağlantılar, panodaki kısayollar).
 * - Değişiklikler geçmişe yeni kayıt eklemeden (replaceState) URL'ye yazılır.
 * - Varsayılan değere eşit olan parametreler URL'den kaldırılır.
 */
export function useUrlFilters(defaults) {
  const [values, setValues] = useState(() => readParams(defaults));
  const syncedRef = useRef(false);

  useEffect(() => {
    // İstemci geçişinde (ör. panodaki kısayol) ilk render, adres çubuğu henüz
    // güncellenmeden çalışır ve eski sayfanın sorgusunu görür. Effect'ler
    // çalıştığında adres güncel olduğu için ilk seferde URL'yi yeniden okuyup
    // değerleri ondan alıyoruz; aksi hâlde aşağıdaki yazma adımı filtreyi siler.
    if (!syncedRef.current) {
      syncedRef.current = true;
      const fromUrl = readParams(defaults);
      const differs = Object.keys(defaults).some((key) => fromUrl[key] !== values[key]);
      if (differs) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setValues((prev) => ({ ...prev, ...fromUrl }));
        return;
      }
    }

    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(values)) {
      if (value === "" || value === null || value === undefined || value === defaults[key]) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }
    const search = params.toString();
    const next = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, "", next);
    }
    // defaults çağıran tarafta sabit kabul edilir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  return [values, setValues];
}
