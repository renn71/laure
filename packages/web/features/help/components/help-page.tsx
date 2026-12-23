"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, SearchX } from "lucide-react";

import { PageHeader, SearchField } from "@/components/ds";
import { fold, matchesSearch } from "@/lib/search";
import { FARM_FLOW, GLOSSARY, HELP_GROUPS, type HelpTopic } from "../content";
import { useHelpTopics } from "../hooks";

/** Cada palabra buscada aparece en el texto, aunque termine distinto: "vacunación" encuentra "vacunas". */
function mentions(query: string, texts: string[]): boolean {
  const text = fold(texts.join(" "));
  return fold(query).split(/\s+/).filter((w) => w.length > 2).every((w) => text.includes(w.slice(0, 5)));
}

function TopicLink({ topic }: { topic: HelpTopic }) {
  return (
    <li>
      <Link href={`/ayuda/${topic.key}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-accent/60 focus-visible:bg-accent focus-visible:outline-none">
        <topic.icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{topic.title}</span>
          <span className="block text-[13px] text-muted-foreground">{topic.summary}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
      </Link>
    </li>
  );
}

function Words({ items }: { items: typeof GLOSSARY }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {items.map((g) => (
        <div key={g.term}>
          <dt className="text-sm font-medium">{g.term}</dt>
          <dd className="text-[13px] text-muted-foreground">{g.meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Portada de la Ayuda: buscador, recorrido de la granja, temas por grupo y palabras. */
export function HelpPage() {
  const topics = useHelpTopics();
  const [search, setSearch] = useState("");
  const query = search.trim();

  const found = useMemo(() => {
    const hits = topics.filter((t) => mentions(query, [t.title, t.summary, t.about, ...t.tasks.flatMap((k) => [k.title, ...k.steps]), ...(t.notes ?? []), ...(t.faq ?? []).flatMap((f) => [f.q, f.a])]));
    // Primero los temas que lo dicen en el título o en su resumen.
    const main = (t: HelpTopic) => (mentions(query, [t.title, t.summary, ...t.tasks.map((k) => k.title)]) ? 0 : 1);
    return hits.sort((a, b) => main(a) - main(b));
  }, [topics, query]);
  const words = useMemo(() => GLOSSARY.filter((g) => matchesSearch(query, g.term, g.meaning)), [query]);
  const visible = new Set(topics.map((t) => t.key));
  const flow = FARM_FLOW.map((s) => (s.topic === "venta-simple" && !visible.has("venta-simple") ? { ...s, topic: "pedidos" } : s));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-4">
        <PageHeader title="Ayuda" description="Qué hace cada parte de Dehesa y cómo se usa." />
        <SearchField value={search} onChange={setSearch} placeholder="¿Qué quieres hacer? Ej.: registrar parto" className="w-full sm:max-w-md" />
      </div>

      {query ? (
        <div className="space-y-6">
          {found.length > 0 && <ul className="divide-y overflow-hidden rounded-lg border">{found.map((t) => <TopicLink key={t.key} topic={t} />)}</ul>}
          {words.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Palabras</h2>
              <Words items={words} />
            </section>
          )}
          {found.length === 0 && words.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <SearchX className="size-6 text-muted-foreground" />
              <p className="text-sm font-medium">No encontramos nada con “{query}”</p>
              <p className="text-[13px] text-muted-foreground">Prueba con una sola palabra, como “peso” o “venta”.</p>
            </div>
          )}
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-base font-semibold">Cómo funciona, de la madre a la venta</h2>
            <ol className="grid overflow-hidden rounded-lg border sm:grid-cols-3 lg:grid-cols-6">
              {flow.map((s, i) => {
                const body = (
                  <>
                    <span className="text-[13px] font-medium tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="block text-sm font-medium">{s.title}</span>
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">{s.text}</span>
                  </>
                );
                return (
                  <li key={s.title} className="-mb-px -mr-px border-b border-r">
                    {visible.has(s.topic) ? (
                      <Link href={`/ayuda/${s.topic}`} className="block h-full p-3 hover:bg-accent/60 focus-visible:bg-accent focus-visible:outline-none">{body}</Link>
                    ) : (
                      <div className="p-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="text-[13px] text-muted-foreground">
              Cada dato se carga una sola vez. Lo que registras en un paso aparece solo en el siguiente.
            </p>
          </section>

          <div className="gap-6 md:columns-2">
            {HELP_GROUPS.map((g) => {
              const items = topics.filter((t) => t.group === g.id);
              if (items.length === 0) return null;
              return (
                <section key={g.id} className="mb-6 break-inside-avoid space-y-2">
                  <h2 className="text-base font-semibold">{g.label}</h2>
                  <ul className="divide-y overflow-hidden rounded-lg border">{items.map((t) => <TopicLink key={t.key} topic={t} />)}</ul>
                </section>
              );
            })}
          </div>

          <section className="space-y-3 border-t pt-6">
            <h2 className="text-base font-semibold">Palabras que vas a ver</h2>
            <Words items={GLOSSARY} />
          </section>
        </>
      )}
    </div>
  );
}
