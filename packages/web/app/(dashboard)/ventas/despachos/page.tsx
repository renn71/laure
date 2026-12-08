import { Suspense } from "react";

import { DispatchPage } from "@/features/sales";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DispatchPage />
    </Suspense>
  );
}
