import { penSpec } from '@greeet/shared/animals';
import { buildAutoPlan, type ExpandedBarn, type SitePen, type SitePlan } from '@greeet/shared/site-plan';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useFarm } from '@/common/hooks/use-farm';
import { getFarmMap } from '@/features/monitor/lib/api';
import type { AnimalRow, BatchRow, EnvironmentType, FarmBarn, FarmPen } from '@/features/monitor/types';

const EMPTY: SitePlan = { version: 1, width: 120, height: 80, items: [] };

export type PenOwner = { pen: FarmPen; barn: FarmBarn; envType: EnvironmentType; mother: AnimalRow | null; batch: BatchRow | null };

/** Todo lo que se ve en la granja 3D: plano (o uno armado solo), galpones, jaulas y quién vive en cada una. */
export function useFarmData(enabled = true) {
  const { token, farmId, ready } = useFarm();
  const qc = useQueryClient();
  const key = useMemo(() => ['monitor', farmId ?? '', 'farm-3d'], [farmId]);
  const q = useQuery({ queryKey: key, queryFn: () => getFarmMap(token!, farmId!), enabled: ready && enabled, staleTime: 30_000 });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: key }), [qc, key]);

  const model = useMemo(() => {
    const d = q.data;
    if (!d) return null;
    const barnById = new Map(d.barns.map((b) => [b.id, b]));
    const envById = new Map(d.environments.map((e) => [e.id, e]));
    const whById = new Map(d.warehouses.map((w) => [w.id, w]));
    const base = d.plan?.items.length ? d.plan : buildAutoPlan({ environments: d.environments, barns: d.barns, warehouses: d.warehouses }, 0.9);
    // Siempre el nombre vigente del registro, no el que tenía al dibujar el plano.
    const plan: SitePlan = {
      ...(base ?? EMPTY),
      items: base.items.map((i) => {
        const ref = !i.refId ? null : i.kind === 'BARN' ? barnById.get(i.refId) : i.kind === 'ENVIRONMENT' ? envById.get(i.refId) : i.kind === 'WAREHOUSE' ? whById.get(i.refId) : null;
        return ref ? { ...i, label: ref.name ?? ('code' in ref ? ref.code : null) ?? i.label } : i;
      }),
    };
    const motherByPen = new Map(d.mothers.filter((m) => m.penId).map((m) => [m.penId!, m]));
    const batchByPen = new Map(d.batches.filter((b) => b.penId).map((b) => [b.penId!, b]));
    const owners = new Map<string, PenOwner>();
    const interiors: ExpandedBarn[] = plan.items.flatMap((item) => {
      const barn = item.kind === 'BARN' && item.refId ? barnById.get(item.refId) : undefined;
      if (!barn) return [];
      const pens: SitePen[] = d.pens
        .filter((p) => p.barnId === barn.id)
        .map((pen) => {
          const mother = motherByPen.get(pen.id) ?? null;
          const batch = batchByPen.get(pen.id) ?? null;
          owners.set(pen.id, { pen, barn, envType: envById.get(barn.environmentId)?.type ?? 'OTHER', mother, batch });
          return { id: pen.id, code: pen.code, row: pen.row, col: pen.col, status: pen.status, ...penSpec(pen, mother, batch) };
        });
      return [{ itemId: item.id, rows: barn.rows, cols: barn.cols, layout: barn.layout ?? null, pens }];
    });
    return { plan, interiors, owners };
  }, [q.data]);

  return { model, loading: q.isLoading, error: q.isError && !q.data, retry: q.refetch, refresh };
}
