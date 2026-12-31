"use client";

import { createContext, use, useState, type ReactNode } from "react";

type Section = { id: string; label: string; content: ReactNode };
const ShowSection = createContext<(id: string) => void>(() => {});
export const useShowSection = () => use(ShowSection);

/**
 * Une section à la fois sur téléphone. Sur grand écran, la conversation est à
 * gauche et tout le reste à droite, sans onglets.
 */
export function Sections({ top, sections }: { top: ReactNode; sections: Section[] }) {
  const [current, setCurrent] = useState(sections[0].id);
  const [first, ...rest] = sections;

  const render = ({ id, label, content }: Section) => (
    <section
      key={id}
      aria-labelledby={`titre-${id}`}
      className={`${id === current ? "flex" : "hidden lg:flex"} flex-col gap-4`}
    >
      <h2 id={`titre-${id}`} className="text-xl font-bold">
        {label}
      </h2>
      {content}
    </section>
  );

  return (
    <ShowSection value={setCurrent}>
      {top}
      <div role="group" aria-label="Sections de la demande" className="flex border-b border-line lg:hidden">
        {sections.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === current}
            onClick={() => setCurrent(id)}
            className={`min-h-12 flex-auto cursor-pointer border-b-4 px-1 text-[15px] font-semibold ${id === current ? "border-primary text-primary" : "border-transparent text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-x-12 lg:grid-cols-2">
        <div>{render(first)}</div>
        <div className="flex flex-col lg:gap-8">{rest.map(render)}</div>
      </div>
    </ShowSection>
  );
}
