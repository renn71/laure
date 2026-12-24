"use client";

import { Coins, HeartPulse, PiggyBank, Scale, TrendingDown } from "lucide-react";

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
  const { can } = useAccess();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Reportes" description="Cuánto deja cada lote, cómo rinden los animales y dónde se pierden" />
      <PageTabs
        tabs={[
          { value: "margen", label: "Margen", icon: Coins, content: <MarginReportPage />, hidden: !can("sales.margin.view") },
          { value: "madres", label: "Madres", icon: PiggyBank, content: <MotherProductivity />, hidden: !can("reports.mothers.view") },
          { value: "verracos", label: "Verracos", icon: HeartPulse, content: <BoarPerformance />, hidden: !can("reports.boars.view") },
          { value: "mortalidad", label: "Mortalidad", icon: TrendingDown, content: <MortalityRegister />, hidden: !can("reports.mortality.view") },
          { value: "comparativo", label: "Comparativo", icon: Scale, content: <BenchmarkCard />, hidden: !can("reports.benchmark.view") },
        ]}
      />
    </div>
  );
}
