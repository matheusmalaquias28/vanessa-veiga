import type { Metadata } from "next";
import { AreaPage } from "@/components/projects/AreaPage";

export const metadata: Metadata = {
  title: { absolute: "Direção de Elenco para Televisão — Vanessa Veiga" },
  description: "18 anos na TV Globo: Segundo Sol, Rock Story, Babilônia, Segunda Chamada, Aruanas, Se Eu Fechar os Olhos Agora e mais.",
  alternates: { canonical: "/projetos/televisao" },
};

export default function TelevisaoPage() {
  return (
    <AreaPage
      config={{
        category: "tv",
        cover: "/images/projetos/segunda-chamada-capa.webp",
        coverFocus: "object-[50%_0%]",
        coverLowered: true,
        headline: (
          <>
            Histórias que atravessam <span className="serif-accent">gerações.</span>
          </>
        ),
        text: "Da dramaturgia aos programas de televisão, uma trajetória marcada por diferentes formatos, personagens e produções que fizeram parte da televisão brasileira.",
        subtext:
          "A experiência de Vanessa na televisão abrange novelas, séries, programas e produções especiais, contemplando diferentes gêneros e perfis artísticos.",
      }}
    />
  );
}
