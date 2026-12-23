import type { Metadata } from "next";
import LandingPage from "./_components/landing-page";
import { safeRedirect } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Dehesa — Gestión inteligente para granjas porcinas",
  description:
    "Software de gestión porcina con trazabilidad completa, alertas automáticas y reportes en tiempo real.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const params = await searchParams;
  const openLogin = params.open === "login";
  const openDemo = params.open === "demo";
  const redirectTo = safeRedirect(params.redirect) ?? "/dashboard";
  return <LandingPage openLogin={openLogin} openDemo={openDemo} redirectTo={redirectTo} />;
}
