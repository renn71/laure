import { MarginReportPage } from "@/features/sales";
import { BenchmarkCard } from "@/features/stats/components/benchmark-card";
import { BoarPerformance } from "@/features/stats/components/boar-performance";
import { MotherProductivity } from "@/features/stats/components/mother-productivity";
import { MortalityRegister } from "@/features/stats/components/mortality-register";

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <MarginReportPage />
      <MotherProductivity />
      <BenchmarkCard />
      <BoarPerformance />
      <MortalityRegister />
    </div>
  );
}
