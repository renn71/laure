"use client";

import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type PropsWithChildren, useState } from "react";
import { Toaster } from "sonner";
import { UnauthorizedError } from "@/lib/api";
import { clearSession } from "@/lib/auth-storage";

export function QueryProvider({ children }: PropsWithChildren) {
  const [qc] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError(error) {
            if (error instanceof UnauthorizedError) {
              void clearSession().then(() => {
                window.location.href = "/login";
              });
            }
          },
        }),
      }),
  );

  return (
    <QueryClientProvider client={qc}>
      {children}
      <Toaster richColors closeButton />
    </QueryClientProvider>
  );
}
