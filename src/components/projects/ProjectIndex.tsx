"use client";

import { useRef, useState } from "react";
import { Flip, gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { categories, categoryOrder, filmGroups, filmKind, projects, type Category, type Project } from "@/lib/content";
import { ProjectCard } from "./ProjectCard";

type Filter = "todos" | Category;

const filters: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  ...categoryOrder.map((c) => ({ id: c as Filter, label: c === "tv" ? "TV" : categories[c].label })),
];

// do mais recente para o mais antigo (ordem já aplicada em `projects`)
const ordered = projects;

export function ProjectIndex() {
  const [filter, setFilter] = useState<Filter>("todos");
  const grid = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState>(null);

  const change = (f: Filter) => {
    if (f === filter) return;
    flipState.current = Flip.getState(grid.current!.querySelectorAll(".pi-item"));
    setFilter(f);
  };

  useGSAP(
    () => {
      const state = flipState.current;
      if (!state) {
        gsap.from(".pi-item", { y: 60, autoAlpha: 0, duration: 1.1, stagger: 0.04, ease: "cine", delay: 0.4 });
        return;
      }
      flipState.current = null;
      Flip.from(state, {
        duration: 0.8,
        ease: "fold",
        stagger: 0.02,
        absolute: true,
        onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: "cine", delay: 0.2 }),
        onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.92, duration: 0.4 }),
        onComplete: () => ScrollTrigger.refresh(),
      });
    },
    { scope: grid, dependencies: [filter] },
  );

  const items = ordered.filter((p) => filter === "todos" || p.category === filter);
  // no filtro Cinema, longas e curtas aparecem em seções separadas
  const sections: { title?: string; items: Project[] }[] =
    filter === "cinema"
      ? filmGroups.map((g) => ({ title: g.title, items: items.filter((p) => filmKind(p) === g.kind) }))
      : [{ items }];
  const count = items.length;

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-5 mb-12 flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 bg-canvas/90 px-5 pb-4 pt-24 backdrop-blur-md md:-mx-10 md:px-10 md:pt-28">
        <div role="tablist" aria-label="Filtrar por área" className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => change(f.id)}
              className={`rounded-full border px-5 py-2 text-[0.8125rem] transition-colors duration-300 ${
                filter === f.id ? "border-ink bg-ink text-paper" : "border-ink/20 hover:border-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-xs font-light text-ink/60 tabular-nums">{count} produções</p>
      </div>

      {/* grade por linhas, do mais recente ao mais antigo (esquerda → direita); todos os cards em 16:9, imagem inteira */}
      <div ref={grid} className="space-y-16">
        {sections.map(
          (s) =>
            s.items.length > 0 && (
              <section key={s.title ?? "todos"}>
                {s.title && (
                  <div className="mb-8 flex items-end justify-between border-t border-ink/15 pt-6">
                    <h2 className="display text-[clamp(1.75rem,3vw,3rem)]">{s.title}</h2>
                    <p className="text-xs font-light text-ink/60 tabular-nums">{s.items.length} produções</p>
                  </div>
                )}
                <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                  {s.items.map((p) => (
                    <div key={p.slug} data-flip-id={p.slug} className="pi-item">
                      <ProjectCard project={p} aspect="aspect-video" contain />
                    </div>
                  ))}
                </div>
              </section>
            ),
        )}
      </div>
    </div>
  );
}
