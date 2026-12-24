"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { PageHeader } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/features/access/hooks/use-access";
import { helpTopic } from "../content";
import { useHelpTopics } from "../hooks";

/** Un tema de ayuda: para qué sirve, cómo se hace cada cosa y dudas comunes. */
export function HelpTopicPage({ topicKey }: { topicKey: string }) {
  const topics = useHelpTopics();
  const { isSuperAdmin, ready } = useAccess();
  const topic = helpTopic(topicKey);
  if (!topic) return null;

  const allowed = topics.some((t) => t.key === topic.key);
  const related = topics.filter((t) => topic.related?.includes(t.key));

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <div className="space-y-3">
        <Link href="/ayuda" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Toda la ayuda
        </Link>
        <PageHeader
          title={topic.title}
          actions={
            // El superadmin no opera granjas: la pantalla lo rechazaría.
            topic.url && allowed && ready && !isSuperAdmin ? (
              <Button asChild variant="outline"><Link href={topic.url}>Abrir <ArrowRight className="size-3.5" /></Link></Button>
            ) : undefined
          }
        />
        <p className="text-[15px] leading-relaxed text-muted-foreground">{topic.about}</p>
        {ready && !allowed && (
          <p className="text-[13px] text-muted-foreground">Tu granja o tu puesto no tiene esta parte activa. Un administrador puede cambiarlo.</p>
        )}
      </div>

      {topic.tasks.map((task) => (
        <section key={task.title} className="space-y-3">
          <h2 className="text-base font-semibold">{task.title}</h2>
          <ol className="space-y-2.5">
            {task.steps.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm leading-relaxed">
                <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums">{i + 1}</span>
                <span className="min-w-0">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {topic.notes && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Bueno saber</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
            {topic.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </section>
      )}

      {topic.faq && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Dudas comunes</h2>
          <dl className="space-y-3 text-sm leading-relaxed">
            {topic.faq.map((f) => (
              <div key={f.q}>
                <dt className="font-medium">{f.q}</dt>
                <dd className="text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {related.length > 0 && (
        <nav aria-label="Temas relacionados" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-[13px]">
          <span className="text-muted-foreground">Sigue con</span>
          {related.map((t) => (
            <Link key={t.key} href={`/ayuda/${t.key}`} className="font-medium underline underline-offset-4 hover:text-primary-strong">{t.title}</Link>
          ))}
        </nav>
      )}
    </article>
  );
}
