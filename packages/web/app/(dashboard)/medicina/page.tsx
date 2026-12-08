import { ExpiryLotsCard } from "@/features/compliance/components/expiry-lots-card";
import { InventoryPage } from "@/features/inventory";
import { ReorderCard } from "@/features/medicine/components/reorder-card";

export default function MedicinaPage() {
  return (
    <div className="flex flex-col gap-4">
      <InventoryPage category="MEDICINE" />
      <ReorderCard category="MEDICINE" />
      <ExpiryLotsCard category="MEDICINE" />
    </div>
  );
}
