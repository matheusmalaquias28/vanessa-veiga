import Image from "next/image";
import Link from "next/link";
import { byCategory, categories, categoryOrder, filmGroups, filmKind, getProject, type Category, type Project } from "@/lib/content";
import { ArrowLink } from "../ui/ArrowLink";
import { FadeUp, RevealImage, SplitReveal } from "../ui/motion";
import { ProjectCard } from "./ProjectCard";

export type AreaConfig = {
  category: Category;
  headline: React.ReactNode;
  text: string;
  subtext?: string;
  /** Imagem de capa da abertura; sem ela, usa a do primeiro destaque */
  cover?: string;
  /** Enquadramento da capa (object-position), ex.: "object-top" */
  coverFocus?: string;
  /** Desce a capa, deixando uma faixa escura em cima (para fotos sem respiro acima das cabeças) */
  coverLowered?: boolean;
  closing?: { title: string; cta: string; href: string };
  dark?: boolean;
};

function Meta({ p }: { p: Project }) {
  const rows = [
    ["Ano", p.year],
    ["Formato", p.format],
    ["Produção", p.production],
    ["Plataforma", p.platform],
    ["Direção", p.direction],
  ].filter(([, v]) => v) as [string, string][];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="eyebrow mb-1 text-[0.5625rem] opacity-50">{k}</dt>
          <dd className="font-light">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AreaPage({ config }: { config: AreaConfig }) {
  const cat = categories[config.category];
  const all = byCategory(config.category);
  // tudo por ano: os três mais recentes em destaque, o restante na galeria, na mesma ordem
  const featured = all.slice(0, 3);
  const rest = all.slice(3);
  const next = categories[categoryOrder[(categoryOrder.indexOf(config.category) + 1) % categoryOrder.length]];
  const dark = config.dark;

  // TV separa novelas, séries e programas/especiais; filmes separam longas de curtas
  const groups =
    config.category === "tv"
      ? [
          { title: "Novelas", items: rest.filter((p) => p.tvGroup === "dramaturgia" && p.format === "Novela") },
          { title: "Séries", items: rest.filter((p) => p.tvGroup === "dramaturgia" && p.format !== "Novela") },
          { title: "Programas & Especiais", items: rest.filter((p) => p.tvGroup === "programas") },
        ]
      : [
          ...filmGroups.map((g) => ({ title: g.title, items: rest.filter((p) => filmKind(p) === g.kind) })),
          { title: "Demais produções", items: rest.filter((p) => !filmKind(p)) },
        ];

  return (
    <div className={dark ? "bg-ink text-paper" : "bg-canvas text-ink"}>
      {/* abertura */}
      {/* no celular a capa aparece inteira no topo, com o texto abaixo; no desktop
          ocupa a tela toda, sem parallax, para não perder as bordas da imagem */}
      <section data-theme="dark" className="relative flex flex-col overflow-hidden bg-ink text-paper lg:min-h-[100svh] lg:justify-end">
        <RevealImage
          src={config.cover ?? featured[0].image}
          alt=""
          priority
          immediate
          natural
          className={`mt-20 [mask-image:linear-gradient(to_bottom,black_70%,transparent)] lg:!absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 ${
            config.coverLowered
              ? "lg:top-[14svh] lg:[mask-image:linear-gradient(to_bottom,transparent,black_18%)]"
              : "lg:top-0 lg:[mask-image:none]"
          }`}
          imgClassName={`opacity-75 lg:absolute lg:inset-0 lg:!h-full lg:object-cover ${config.coverFocus ?? ""}`}
        />
        <div className="absolute inset-0 hidden bg-gradient-to-t from-ink via-ink/40 to-ink/20 lg:block" />
        <div className="relative grid gap-10 px-5 pb-12 pt-6 md:px-10 lg:pt-40 md:pb-16 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <FadeUp immediate>
              <p className="eyebrow mb-6 text-paper/70">
                <Link href="/projetos" className="hover:text-crimson">
                  Projetos
                </Link>{" "}
                / {cat.label} · {all.length} produções
              </p>
            </FadeUp>
            <SplitReveal as="h1" immediate className="display max-w-[14ch] text-[clamp(2.1rem,5.6vw,6.65rem)]">
              {config.headline}
            </SplitReveal>
          </div>
          <FadeUp immediate delay={0.2} className="lg:col-span-4">
            <p className="body-lg text-paper/80">{config.text}</p>
            {config.subtext && <p className="mt-4 text-sm font-light text-paper/55">{config.subtext}</p>}
          </FadeUp>
        </div>
      </section>

      {/* destaques alternados */}
      <section data-theme={dark ? "dark" : "light"} className="space-y-24 px-5 py-24 md:space-y-40 md:px-10 md:py-36">
        {featured.map((p, i) => {
            const flip = i % 2 === 1;
            return (
              <article key={p.slug} className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
                <Link
                  href={`/projetos/${p.slug}`}
                  className={`group block lg:col-span-7 ${flip ? "lg:order-2 lg:col-start-6" : ""}`}
                  aria-label={p.title}
                >
                  <RevealImage
                    src={p.image}
                    alt={p.title}
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    from={flip ? "right" : "left"}
                    parallax={0}
                    className="aspect-video bg-ink-soft"
                    imgClassName="!object-contain"
                    hoverClassName="transition-transform duration-[1400ms] ease-[var(--ease-out-expo)] group-hover:scale-[1.04]"
                  />
                </Link>
                <FadeUp className={`lg:col-span-5 ${flip ? "lg:order-1" : ""}`}>
                  <p className="eyebrow mb-5 opacity-50">0{i + 1}</p>
                  <h2 className="display text-[clamp(1.575rem,3.08vw,3.325rem)]">{p.title}</h2>
                  {p.description && <p className="body-lg mt-6 max-w-[40ch] opacity-75">{p.description}</p>}
                  <div className="mt-8">
                    <Meta p={p} />
                  </div>
                  <div className="mt-10">
                    <ArrowLink href={`/projetos/${p.slug}`}>Ver projeto</ArrowLink>
                  </div>
                </FadeUp>
              </article>
            );
          })}
      </section>

      {/* galeria */}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} data-theme={dark ? "dark" : "light"} className="px-5 pb-24 md:px-10 md:pb-36">
              <div className={`mb-10 flex items-end justify-between border-t pt-6 md:mb-14 ${dark ? "border-paper/15" : "border-ink/15"}`}>
                <h2 className="display text-[clamp(1.225rem,2.1vw,2.1rem)]">{g.title}</h2>
                <p className="text-xs font-light opacity-50">{g.items.length} produções</p>
              </div>
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                {g.items.map((p, i) => (
                  <FadeUp key={p.slug} delay={(i % 4) * 0.06}>
                    <ProjectCard project={p} showCategory={false} aspect="aspect-video" contain />
                  </FadeUp>
                ))}
              </div>
            </section>
          ),
      )}

      {/* fechamento */}
      {config.closing && (
        <section data-theme={dark ? "dark" : "light"} className="px-5 pb-24 md:px-10 md:pb-36">
          <div className={`grid gap-10 border-t pt-16 lg:grid-cols-12 ${dark ? "border-paper/15" : "border-ink/15"}`}>
            <SplitReveal className="display text-[clamp(1.575rem,3.5vw,3.85rem)] lg:col-span-8">{config.closing.title}</SplitReveal>
            <div className="flex items-end lg:col-span-4 lg:justify-end">
              <ArrowLink href={config.closing.href}>{config.closing.cta}</ArrowLink>
            </div>
          </div>
        </section>
      )}

      {/* próxima área */}
      <Link href={next.href} data-theme="dark" className="group relative block h-[70svh] overflow-hidden bg-ink text-paper">
        <Image
          src={next.image}
          alt=""
          fill
          sizes="100vw"
          className={`object-cover opacity-50 transition-[transform,opacity] duration-[1600ms] ease-[var(--ease-out-expo)] group-hover:scale-105 group-hover:opacity-70 ${next.imageFocus ?? ""}`}
        />
        <div className="absolute inset-0 flex flex-col justify-end px-5 pb-12 md:px-10 md:pb-16">
          <p className="eyebrow mb-4 text-paper/70">Próxima área</p>
          <p className="display flex items-end gap-6 text-[clamp(3.5rem,12vw,13rem)] leading-[0.8]">
            {next.label}
            <span className="mb-[2vw] hidden h-px w-24 bg-paper transition-[width] duration-700 ease-[var(--ease-out-expo)] group-hover:w-48 md:block" />
          </p>
        </div>
      </Link>
    </div>
  );
}
