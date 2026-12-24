"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Baby, ChevronRight, CircleAlert, ClipboardPlus, Droplets, HeartCrack, RefreshCw, RotateCcw, Skull, Stethoscope, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Can } from "@/components/can";
import { Callout, Page, PageHeader, Panel } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { dateInputToIso, todayInput } from "@/features/finance/lib/format";
import { getMotherProductivity } from "@/features/stats/lib/api";
import { createTask } from "@/features/tasks/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { DIAGNOSTIC_PROBLEMS, type DiagnosticProblem, type DiagnosticResult } from "../lib/diagnostic-tree";

const ICONS: Record<string, LucideIcon> = {
  "return-to-heat": RefreshCw,
  abortions: HeartCrack,
  stillborn: Baby,
  "preweaning-mortality": Skull,
  "post-weaning": Droplets,
};

/** Respuesta elegida: el nodo donde se eligió y adónde lleva. */
type Answer = { question: string; label: string; next: string };

function Result({ farmId, problem, answers, result }: { farmId: string; problem: DiagnosticProblem; answers: Answer[]; result: DiagnosticResult }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [done, setDone] = useState<string[]>([]);
  const toggle = (c: string) => setDone((d) => (d.includes(c) ? d.filter((x) => x !== c) : [...d, c]));
  const left = result.check.filter((c) => !done.includes(c));

  const task = useMutation({
    mutationFn: () =>
      createTask(farmId, {
        title: `Revisar: ${problem.title}`,
        description: [
          `Guía de diagnóstico: ${result.title}. ${answers.map((a) => a.label).join(" · ")}`,
          `Revisar:\n${(left.length ? left : result.check).map((c) => `- ${c}`).join("\n")}`,
          `Hacer:\n${result.actions.map((c) => `- ${c}`).join("\n")}`,
        ].join("\n\n").slice(0, 2000),
        type: "OTHER",
        priority: "HIGH",
        dueDate: dateInputToIso(todayInput()),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Tarea creada para hoy", { action: { label: "Ver tareas", onClick: () => router.push("/tareas") } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-lg bg-primary/25 px-4 py-3.5 dark:bg-primary/15">
        <p className="text-xs text-muted-foreground">Lo más probable</p>
        <h2 className="font-brand text-xl font-semibold tracking-tight">{result.title}</h2>
      </div>

      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        <section>
          <h3 className="text-sm font-semibold">Causas probables</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed marker:text-primary-strong">
            {result.causes.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </section>
        <section>
          <h3 className="text-sm font-semibold">
            Qué revisar <span className="font-normal text-muted-foreground tabular-nums">{done.length} de {result.check.length}</span>
          </h3>
          <ul className="mt-1 space-y-0.5">
            {result.check.map((c) => (
              <li key={c}>
                <label className="-mx-2 flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-[13px] leading-relaxed hover:bg-muted/60">
                  <Checkbox className="mt-0.5" checked={done.includes(c)} onCheckedChange={() => toggle(c)} />
                  <span className={cn(done.includes(c) && "text-muted-foreground line-through")}>{c}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="border-t pt-5">
        <h3 className="text-sm font-semibold">Qué hacer</h3>
        <ol className="mt-2.5 space-y-2.5">
          {result.actions.map((c, i) => (
            <li key={c} className="flex gap-3 text-[13px] leading-relaxed">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">{i + 1}</span>
              {c}
            </li>
          ))}
        </ol>
      </section>

      <Callout tone="warning" icon={<CircleAlert />}>Es una orientación, no un diagnóstico. Consulta a tu veterinario antes de tratar.</Callout>

      <Can permission="tasks.list.create">
        <Button className="self-start" disabled={task.isPending || task.isSuccess} onClick={() => task.mutate()}>
          <ClipboardPlus className="size-3.5" /> {task.isSuccess ? "Tarea creada" : "Crear tarea con estos pasos"}
        </Button>
      </Can>
    </div>
  );
}

export function DiagnosticPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  // En escritorio la lista está siempre a la vista y abre con el primer problema; en celular se elige primero.
  const [picked, setPicked] = useState<DiagnosticProblem | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const problem = picked ?? DIAGNOSTIC_PROBLEMS[0];
  const node = problem.nodes[answers.at(-1)?.next ?? problem.root];

  const { data } = useQuery({
    queryKey: ["mother-productivity", farmId],
    queryFn: () => getMotherProductivity(farmId),
    enabled: !!farmId,
  });

  function metric(p: DiagnosticProblem): string | null {
    if (!p.metric || !data) return null;
    if (p.metric === "preWeaningMortalityPct") {
      const v = data.farm.preWeaningMortalityPct;
      return v == null ? null : `${v}% en tu granja`;
    }
    const v = data.farm.losses[p.metric];
    return v > 0 ? `${v} en tu granja` : null;
  }

  const pick = (p: DiagnosticProblem | null) => { setPicked(p); setAnswers([]); };

  return (
    <Page>
      <PageHeader title="Guía de diagnóstico" description="Elige qué está pasando y responde. Te dice las causas probables, qué revisar y qué hacer." />

      <div className="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
        <nav aria-label="Problemas" className={cn("rounded-xl border bg-card p-2", picked && "hidden lg:block")}>
          <p className="px-2.5 pb-1.5 pt-1 text-xs font-medium text-muted-foreground">¿Qué está pasando?</p>
          <ul className="space-y-0.5">
            {DIAGNOSTIC_PROBLEMS.map((p) => {
              const Icon = ICONS[p.id] ?? Stethoscope;
              const active = p.id === problem.id;
              const m = metric(p);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-current={active || undefined}
                    onClick={() => pick(p)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active && "lg:bg-primary/30 lg:hover:bg-primary/30 lg:dark:bg-primary/20",
                    )}
                  >
                    <Icon className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", active && "lg:text-primary-strong")} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-snug">{p.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{p.description}</span>
                      {m && <span className="mt-1 block text-xs font-medium text-primary-strong tabular-nums">{m}</span>}
                    </span>
                    <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground lg:hidden" />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={cn("min-w-0", !picked && "hidden lg:block")}>
          <Button type="button" variant="ghost" size="sm" className="-ml-2 mb-2 lg:hidden" onClick={() => pick(null)}>
            <ArrowLeft className="size-3.5" /> Otro problema
          </Button>
          <Panel className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[13px] font-medium text-muted-foreground">{problem.title}</h2>
              {answers.length > 0 && (
                <Button type="button" variant="ghost" size="sm" className="-mr-2 -mt-1.5" onClick={() => setAnswers([])}><RotateCcw className="size-3.5" /> Empezar de nuevo</Button>
              )}
            </div>

            {answers.length > 0 && (
              <ol className="mt-3 space-y-2">
                {answers.map((a, i) => (
                  <li key={a.next} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                    <div className="min-w-0 text-[13px]">
                      <p className="text-xs text-muted-foreground">{a.question}</p>
                      <p className="font-medium">{a.label}</p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" aria-label={`Cambiar respuesta: ${a.question}`} onClick={() => setAnswers(answers.slice(0, i))}>Cambiar</Button>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-4">
              {"result" in node ? (
                <Result key={`${problem.id}-${node.id}`} farmId={farmId} problem={problem} answers={answers} result={node.result} />
              ) : (
                <>
                  <p className="font-brand text-xl font-semibold tracking-tight">{node.question}</p>
                  {node.hint && <p className="mt-1 text-[13px] text-muted-foreground">{node.hint}</p>}
                  <div className="mt-4 flex flex-col gap-2">
                    {node.options.map((o) => (
                      <button
                        key={o.next}
                        type="button"
                        onClick={() => { setPicked(problem); setAnswers([...answers, { question: node.question, label: o.label, next: o.next }]); }}
                        className="group flex min-h-13 cursor-pointer items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors hover:border-primary-strong/50 hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {o.label}
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </Page>
  );
}
