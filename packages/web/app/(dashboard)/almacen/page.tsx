import { FoodPage } from "@/features/food";
import { RationCard } from "@/features/food/components/ration-card";

export default function AlmacenPage() {
  return (
    <div className="flex flex-col gap-4">
      <FoodPage />
      <RationCard />
    </div>
  );
}
