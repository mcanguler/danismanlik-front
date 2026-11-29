"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Aranabilir seçim kutusu: yazdıkça `items` filtrelenir, ok tuşları + Enter
 * ile seçilir, Escape kapatır. Seçimden sonra arama metni temizlenir
 * (seçilen değer çağıran tarafta ayrıca gösterilir).
 *
 * Liste `body`'ye portal ile, input'un konumuna `fixed` olarak açılır; bu
 * sayede `overflow-hidden` kartların içinde kırpılmaz. Aşağıda yer yoksa
 * input'un üstünde açılır.
 *
 * @param {{
 *   items: any[],
 *   getKey: (item: any) => string | number,
 *   matches: (item: any, query: string) => boolean,
 *   renderItem: (item: any) => import("react").ReactNode,
 *   onSelect: (item: any) => void,
 *   isDisabled?: (item: any) => boolean,
 *   placeholder?: string,
 *   emptyText?: string,
 *   loading?: boolean,
 *   footer?: import("react").ReactNode,
 *   autoFocus?: boolean,
 *   limit?: number,
 * }} props
 */
export function SearchCombobox({
  items,
  getKey,
  matches,
  renderItem,
  onSelect,
  isDisabled,
  placeholder = "Ara...",
  emptyText = "Sonuç bulunamadı",
  loading = false,
  footer,
  autoFocus = false,
  limit = 50,
  className,
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const inputWrapRef = useRef(null);
  const panelRef = useRef(null);
  const [position, setPosition] = useState(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const normalized = query.trim().toLocaleLowerCase("tr-TR");
  const filtered = (normalized
    ? items.filter((item) => matches(item, normalized))
    : items
  ).slice(0, limit);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => {
      if (
        !rootRef.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointer);
    return () => document.removeEventListener("mousedown", handlePointer);
  }, [open]);

  // Açıkken listenin konumunu input'a göre hesapla; kaydırma ve yeniden
  // boyutlandırmada güncelle.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const update = () => {
      const rect = inputWrapRef.current?.getBoundingClientRect();
      if (!rect) return;
      const maxHeight = 340;
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const placeAbove = below < 220 && above > below;
      setPosition({
        left: rect.left,
        width: rect.width,
        ...(placeAbove
          ? { bottom: window.innerHeight - rect.top + 4, maxHeight: Math.min(maxHeight, above) }
          : { top: rect.bottom + 4, maxHeight: Math.min(maxHeight, Math.max(below, 160)) }),
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  const choose = (item) => {
    if (!item || isDisabled?.(item)) return;
    onSelect(item);
    setQuery("");
    setOpen(false);
    setActiveIndex(0);
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      if (open && filtered[activeIndex]) {
        event.preventDefault();
        choose(filtered[activeIndex]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className={cn("relative", className)} ref={rootRef}>
      <div className="relative" ref={inputWrapRef}>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          autoComplete="off"
          autoFocus={autoFocus}
          className="h-10 w-full rounded-lg border border-input bg-transparent pl-9 pr-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          type="text"
          value={query}
        />
        {loading && (
          <LoaderCircle className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      {open && position && typeof document !== "undefined" && createPortal(
        <div
          className="fixed z-[60] flex flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg"
          ref={panelRef}
          style={{
            left: position.left,
            width: position.width,
            top: position.top,
            bottom: position.bottom,
            maxHeight: position.maxHeight,
          }}
        >
          <ul className="min-h-0 flex-1 overflow-y-auto p-1" id={listId} role="listbox">
            {loading && filtered.length === 0 && (
              <li className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" />
                Yükleniyor...
              </li>
            )}
            {!loading && filtered.length === 0 && (
              <li className="px-3 py-3 text-sm text-muted-foreground">
                {emptyText}
              </li>
            )}
            {filtered.map((item, index) => {
              const disabled = Boolean(isDisabled?.(item));
              return (
                <li
                  aria-disabled={disabled}
                  aria-selected={index === activeIndex}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-2 text-sm transition-colors",
                    index === activeIndex && !disabled && "bg-accent",
                    disabled && "cursor-not-allowed opacity-50"
                  )}
                  key={getKey(item)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(item);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  role="option"
                >
                  {renderItem(item)}
                </li>
              );
            })}
          </ul>
          {footer && <div className="shrink-0 border-t p-1">{footer}</div>}
        </div>,
        document.body
      )}
    </div>
  );
}
