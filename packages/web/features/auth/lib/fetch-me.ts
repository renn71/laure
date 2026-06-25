import { apiFetch, UnauthorizedError } from "@/lib/api";
import type { MeResponse } from "@/features/auth/types";

export async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new UnauthorizedError();
  return res.json() as Promise<MeResponse>;
}
