import { redirect } from "next/navigation";
// import { MyPlanPage } from "@/features/billing/components/my-plan-page";

/** Mi plan está oculto por ahora (ver lib/settings-tabs.ts). */
export default function Page() {
  // return <MyPlanPage />;
  redirect("/configuracion");
}
