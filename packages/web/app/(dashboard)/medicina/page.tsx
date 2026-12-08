import { ExpiryLotsCard } from "@/features/compliance/components/expiry-lots-card";
import { InventoryPage } from "@/features/inventory";

export default function MedicinaPage() {
  return (
    <div className="flex flex-col gap-4">
      <InventoryPage category="MEDICINE" />
      <ExpiryLotsCard category="MEDICINE" />
    </div>
  );
}
