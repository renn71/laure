import { Suspense } from "react";
import { KardexPage } from "@/features/warehouses";

export default function Page() {
  // KardexPage lee ?almacen= / ?insumo= con useSearchParams.
  return (
    <Suspense>
      <KardexPage />
    </Suspense>
  );
}
