"use client";

import { PageHeader } from "@/components/ds";
import { PageTabs } from "@/components/page-tabs";
import { useAccess } from "@/features/access/hooks/use-access";
import { MarginReportPage } from "@/features/sales";
import { BenchmarkCard } from "./benchmark-card";
import { BoarPerformance } from "./boar-performance";
import { MotherProductivity } from "./mother-productivity";
import { MortalityRegister } from "./mortality-register";

/** Reportes en pestañas: cada uno es largo y apilados obligaban a bajar mucho. */
export function ReportsPage() {
  const { canAny } = useAccess();
  const reports = canAny(["reports.view"]);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Reportes" description="Márgenes, productividad, verracos y mortalidad de la granja" />
      <PageTabs
        tabs={[
          { value: "margen", label: "Margen por lote", content: <MarginReportPage />, hidden: !canAny(["sales.view"]) },
          { value: "madres", label: "Productividad de madres", content: <MotherProductivity />, hidden: !reports },
          { value: "verracos", label: "Verracos", content: <BoarPerformance />, hidden: !reports },
          { value: "mortalidad", label: "Mortalidad", content: <MortalityRegister />, hidden: !reports },
          { value: "comparativo", label: "Comparativo", content: <BenchmarkCard />, hidden: !reports },
        ]}
      />
    </div>
  );
}
