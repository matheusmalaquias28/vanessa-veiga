"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { GalleryPhoto } from "@/lib/galleries";

/** Galeria em colunas (masonry) com visualização ampliada. */
export function Gallery({ photos, title }: { photos: readonly GalleryPhoto[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const total = photos.length;
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + total) % total)), [total]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, go]);

  const current = open === null ? null : photos[open];

  return (
    <>
      <div className={total === 1 ? "max-w-4xl" : "columns-1 gap-5 sm:columns-2 lg:columns-3"}>
        {photos.map(([src, w, h], i) => (
          <button
            key={src}
            type="button"
            onClick={() => setOpen(i)}
            className="group mb-5 block w-full cursor-zoom-in overflow-hidden bg-ink/5 break-inside-avoid"
            aria-label={`Ampliar foto ${i + 1} de ${title}`}
          >
            <Image
              src={src}
              alt={`${title}, foto ${i + 1}`}
              width={w}
              height={h}
              sizes={total === 1 ? "(min-width: 1024px) 56rem, 100vw" : "(min-width: 1024px) 32vw, (min-width: 640px) 50vw, 100vw"}
              className="h-auto w-full transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
            />
          </button>
        ))}
      </div>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title}: foto ${open! + 1} de ${total}`}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-ink p-4 md:p-12"
          onClick={() => setOpen(null)}
        >
          <Image
            key={current[0]}
            src={current[0]}
            alt={`${title}, foto ${open! + 1}`}
            width={current[1]}
            height={current[2]}
            sizes="100vw"
            className="max-h-full w-auto max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <p className="eyebrow absolute left-5 top-5 text-paper/70 md:left-10 md:top-8">
            {open! + 1} / {total}
          </p>
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="absolute right-4 top-3 grid size-12 place-items-center text-3xl font-extralight text-paper/80 hover:text-crimson md:right-8 md:top-6"
            aria-label="Fechar"
          >
            ×
          </button>
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => (e.stopPropagation(), go(-1))}
                className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-paper/10 text-paper hover:bg-crimson md:left-6"
                aria-label="Foto anterior"
              >
                ←
              </button>
              <button
                type="button"
                onClick={(e) => (e.stopPropagation(), go(1))}
                className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-paper/10 text-paper hover:bg-crimson md:right-6"
                aria-label="Próxima foto"
              >
                →
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
