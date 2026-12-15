"use client";

import { useEffect, useState } from "react";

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

  useEffect(() => {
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
