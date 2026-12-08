"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { clearAccessToken } from "@/lib/auth-storage";

export function useAuth() {
  const { data: user } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchMe,
    retry: false,
    // Corto: los permisos pueden cambiar (roles o módulos) y el menú debe reflejarlo pronto.
    staleTime: 60 * 1000,
  });

  function logout() {
    clearAccessToken();
    window.location.href = "/login";
  }

  return { user: user ?? null, logout };
}
