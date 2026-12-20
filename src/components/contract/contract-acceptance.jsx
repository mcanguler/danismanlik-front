"use client";

import { useEffect, useState } from "react";
import { FileText, LoaderCircle } from "lucide-react";
import {
  SiteModal,
  siteModalPrimaryButton,
  siteModalSecondaryButton,
} from "@/components/ui/site-modal";
import { isApiError } from "@/lib/query-errors";
import { useCheckoutContractsQuery } from "@/lib/contracts";
import { CONTRACT_PROSE_CLASS, markdownToHtml } from "@/lib/markdown";
import { cn } from "@/lib/utils";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Sözleşme metnini (Markdown) biçimlendirilmiş olarak gösterir.
 * markdownToHtml girdiyi önce escape ettiği için HTML enjeksiyonu yapılamaz.
 */
export function ContractContent({ content, className }) {
  return (
    <div
      className={cn(CONTRACT_PROSE_CLASS, className)}
      dangerouslySetInnerHTML={{ __html: markdownToHtml(content) }}
    />
  );
}

/** Sipariş sözleşmesini ayrı pencerede yazdırılabilir biçimde açar. */
export function printContract(contract) {
  const win = window.open("", "_blank", "width=860,height=960");
  if (!win) return;
  const title = escapeHtml(contract.title || "Satış Sözleşmesi");
  const content = markdownToHtml(contract.content);
  // Metin kendi başlığıyla başlıyorsa başlığı tekrar yazma.
  const heading = /^\s*<h1>/.test(content)
    ? ""
    : `<h1>${title}</h1>`;
  win.document.write(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Georgia,serif;font-size:13px;line-height:1.6;color:#111;padding:32px;max-width:760px;margin:0 auto}h1{font-size:18px}h2{font-size:15px;margin-top:20px}h3{font-size:13px}ul,ol{padding-left:20px}hr{border:0;border-top:1px solid #ccc}</style></head><body>${heading}${content}</body></html>`
  );
  win.document.close();
  win.focus();
  win.print();
}

/**
 * Checkout/randevu sözleşme onayları: sepet içeriğine uygulanan her aktif
 * sözleşme için ayrı bir onay kutusu + görüntüleme penceresi.
 *
 * Hangi sözleşmelerin gösterileceğine backend karar verir (ön bilgilendirme
 * formu ve mesafeli satış her siparişte; hizmet sözleşmesi seans/seans
 * paketinde; eğitim sözleşmesi eğitimde). Siparişe de aynı şablonlar
 * kaydedilir ve sipariş detayında gösterilir.
 *
 * `onCheckedChange(true)` yalnızca listelenen sözleşmelerin tamamı
 * onaylandığında (veya onaylanacak sözleşme olmadığında) çağrılır.
 *
 * @param {{ itemTypes: string[], onCheckedChange: (accepted: boolean) => void }} props
 */
export function ContractAcceptance({ itemTypes, onCheckedChange }) {
  const query = useCheckoutContractsQuery(itemTypes);
  const contracts = query.data ?? [];
  const [accepted, setAccepted] = useState(() => new Set());
  const [openType, setOpenType] = useState(null);
  const openContract = contracts.find((item) => item.type === openType) ?? null;

  // Liste yüklenemezse akış kilitlenmesin: tek genel onay kutusu gösterilir,
  // asıl kontrolü backend yapar.
  const fallback = query.isError;
  const allAccepted = fallback
    ? accepted.has("__fallback")
    : query.isSuccess && contracts.every((item) => accepted.has(item.type));

  useEffect(() => {
    onCheckedChange?.(allAccepted);
  }, [allAccepted, onCheckedChange]);

  const toggle = (type, value) => {
    setAccepted((current) => {
      const next = new Set(current);
      if (value) next.add(type);
      else next.delete(type);
      return next;
    });
  };

  if (query.isPending && query.fetchStatus !== "idle") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" />
        Sözleşmeler yükleniyor...
      </div>
    );
  }

  if (fallback) {
    return (
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
        <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
          <input
            checked={accepted.has("__fallback")}
            className="mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-burgundy-light"
            onChange={(event) => toggle("__fallback", event.target.checked)}
            type="checkbox"
          />
          <span className="text-sm leading-snug text-foreground">
            Ön bilgilendirme formunu ve satış sözleşmelerini okudum, kabul
            ediyorum.
            <span className="mt-1 block text-xs text-muted-foreground">
              {isApiError(query.error)
                ? query.error.message
                : "Sözleşme metinleri şu an yüklenemedi."}{" "}
              <button
                className="font-medium text-primary underline underline-offset-2"
                onClick={(event) => {
                  event.preventDefault();
                  query.refetch();
                }}
                type="button"
              >
                Tekrar dene
              </button>
            </span>
          </span>
        </label>
      </div>
    );
  }

  if (contracts.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-primary/20 bg-primary/5 p-4">
      {contracts.map((contract) => (
        <label
          className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
          key={contract.type}
        >
          <input
            checked={accepted.has(contract.type)}
            className="mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-burgundy-light"
            onChange={(event) => toggle(contract.type, event.target.checked)}
            type="checkbox"
          />
          <span className="text-sm leading-snug text-foreground">
            <button
              className="font-semibold text-primary underline underline-offset-2 hover:text-burgundy-light"
              onClick={(event) => {
                event.preventDefault();
                setOpenType(contract.type);
              }}
              type="button"
            >
              {formatContractTitle(contract.title)}
            </button>{" "}
            metnini okudum ve kabul ediyorum.
          </span>
        </label>
      ))}

      <SiteModal
        description={
          openContract?.version ? `Sürüm ${openContract.version}` : undefined
        }
        footer={
          openContract &&
          (accepted.has(openContract.type) ? (
            <button
              className={siteModalSecondaryButton}
              onClick={() => setOpenType(null)}
              type="button"
            >
              Kapat
            </button>
          ) : (
            <>
              <button
                className={siteModalSecondaryButton}
                onClick={() => setOpenType(null)}
                type="button"
              >
                Kapat
              </button>
              <button
                className={siteModalPrimaryButton}
                onClick={() => {
                  toggle(openContract.type, true);
                  setOpenType(null);
                }}
                type="button"
              >
                Okudum, kabul ediyorum
              </button>
            </>
          ))
        }
        icon={FileText}
        onOpenChange={(open) => {
          if (!open) setOpenType(null);
        }}
        open={Boolean(openContract)}
        size="xl"
        title={formatContractTitle(openContract?.title)}
      >
        {openContract?.content ? (
          <ContractContent className="text-sm" content={openContract.content} />
        ) : null}
      </SiteModal>
    </div>
  );
}

/**
 * "MESAFELİ SATIŞ SÖZLEŞMESİ" gibi tamamı büyük harfli başlıkları
 * okunur hâle getirir ("Mesafeli Satış Sözleşmesi").
 */
export function formatContractTitle(title) {
  const value = String(title ?? "").trim();
  if (!value) return "Sözleşme";
  if (value !== value.toLocaleUpperCase("tr-TR")) return value;
  return value
    .toLocaleLowerCase("tr-TR")
    .split(/\s+/)
    .map((word) => word.charAt(0).toLocaleUpperCase("tr-TR") + word.slice(1))
    .join(" ");
}
