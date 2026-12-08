"use client";

import { PageHeader } from "@/components/ds";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { getMotherProductivity } from "@/features/stats/lib/api";

import { DIAGNOSTIC_PROBLEMS, type DiagnosticProblem, type DiagnosticResult } from "../lib/diagnostic-tree";

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">{title}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

function Result({ result }: { result: DiagnosticResult }) {
  return (
    <div className="space-y-4">
      <p className="text-lg font-semibold">{result.title}</p>
      <List title="Causas probables" items={result.causes} />
      <List title="Qué revisar" items={result.check} />
      <List title="Qué hacer" items={result.actions} />
    </div>
  );
}

export function DiagnosticPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [problem, setProblem] = useState<DiagnosticProblem | null>(null);
  // Ruta de nodos recorrida; el último es el nodo actual.
  const [path, setPath] = useState<string[]>([]);

  const { data } = useQuery({
    queryKey: ["mother-productivity", farmId],
    queryFn: () => getMotherProductivity(farmId),
    enabled: !!farmId,
  });

  function metricLabel(p: DiagnosticProblem): string | null {
    if (!p.metric || !data) return null;
    if (p.metric === "preWeaningMortalityPct") {
      const v = data.farm.preWeaningMortalityPct;
      return v == null ? null : `Tu granja: ${v}% de mortalidad`;
    }
    const v = data.farm.losses[p.metric];
    return v > 0 ? `Tu granja: ${v} registrados` : null;
  }

  function start(p: DiagnosticProblem) {
    setProblem(p);
    setPath([p.root]);
  }

  function reset() {
    setProblem(null);
    setPath([]);
  }

  const node = problem ? problem.nodes[path[path.length - 1]] : null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Guía de diagnóstico"
        description="Responde unas preguntas y la guía te orienta sobre las causas probables y qué revisar. Es una ayuda, no un diagnóstico: consulta siempre a tu veterinario antes de tratar."
      />

      {!problem || !node ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {DIAGNOSTIC_PROBLEMS.map((p) => {
            const m = metricLabel(p);
            return (
              <Card key={p.id} className="cursor-pointer transition-colors hover:bg-muted/50" onClick={() => start(p)}>
                <CardContent className="space-y-2 p-4">
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm text-muted-foreground">{p.description}</p>
                  {m && <Badge variant="outline">{m}</Badge>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">{problem.title}</CardTitle>
            <div className="flex gap-2">
              {path.length > 1 && (
                <Button variant="outline" size="sm" onClick={() => setPath((p) => p.slice(0, -1))}>
                  <ArrowLeft className="size-3.5" /> Atrás
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={reset}>
                <RotateCcw className="size-3.5" /> Otro problema
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {"result" in node ? (
              <Result result={node.result} />
            ) : (
              <>
                <div>
                  <p className="font-medium">{node.question}</p>
                  {node.hint && <p className="text-sm text-muted-foreground">{node.hint}</p>}
                </div>
                <div className="flex flex-col gap-2">
                  {node.options.map((o) => (
                    <Button key={o.next} variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" onClick={() => setPath((p) => [...p, o.next])}>
                      {o.label}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
