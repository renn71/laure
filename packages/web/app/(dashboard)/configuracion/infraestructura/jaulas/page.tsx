import { Suspense } from "react";
import { MapView } from "@/features/infrastructure/components/map-view";

export default function Page() {
  return (
    <Suspense>
      <MapView />
    </Suspense>
  );
}
