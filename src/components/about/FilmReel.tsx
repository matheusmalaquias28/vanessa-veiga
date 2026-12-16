import Image from "next/image";

type Photo = { src: string; focus?: string };

/** Uma faixa de película que corre sem fim; o conteúdo vai duplicado para o loop não ter emenda. */
function Strip({ photos, reverse, duration, hidden }: { photos: Photo[]; reverse?: boolean; duration: number; hidden?: boolean }) {
  const loop = [...photos, ...photos];
  return (
    <div
      className="film-track flex w-max"
      style={{ animationDuration: `${duration}s`, animationDirection: reverse ? "reverse" : "normal" }}
      aria-hidden={hidden}
    >
      {loop.map((p, i) => (
        <div key={i} className="relative bg-[#0b0b0b] px-[5px] py-[22px] md:py-[26px]">
          <span className="film-sprockets absolute inset-x-0 top-[7px] md:top-[9px]" aria-hidden />
          <span className="film-sprockets absolute inset-x-0 bottom-[7px] md:bottom-[9px]" aria-hidden />
          <div className="relative aspect-[4/3] h-40 overflow-hidden bg-ink-soft sm:h-48 lg:h-64">
            <Image src={p.src} alt="" fill sizes="(min-width: 1024px) 340px, 260px" className={`object-cover ${p.focus ?? ""}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Dois rolos de filme angulados de ponta a ponta da tela: o da frente nítido,
 * o de trás desfocado, mais escuro e correndo no sentido contrário.
 */
export function FilmReel({ photos, label, className = "" }: { photos: Photo[]; label: string; className?: string }) {
  // o rolo de trás começa de outro ponto da sequência, para as fotos não se alinharem
  const offset = Math.floor(photos.length / 2);
  const back = [...photos.slice(offset), ...photos.slice(0, offset)];

  return (
    <div role="img" aria-label={label} className={`relative overflow-hidden py-24 md:py-32 ${className}`}>
      <div className="absolute inset-x-0 top-[38%] -translate-y-full md:top-[36%]">
        <div className="relative left-1/2 w-[130vw] -translate-x-1/2 rotate-[5deg] scale-[0.85] opacity-80 blur-[3px] brightness-[0.5]">
          <Strip photos={back} reverse duration={90} hidden />
        </div>
      </div>
      <div className="relative left-1/2 w-[130vw] -translate-x-1/2 -rotate-[3deg] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)]">
        <Strip photos={photos} duration={60} />
      </div>
    </div>
  );
}
