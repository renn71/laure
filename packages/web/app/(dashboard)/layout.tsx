import type { PropsWithChildren } from "react";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { HelpButton } from "@/features/help";
import { AccessGate } from "@/components/access-gate";
import { PageTransition } from "@/components/page-transition";
import { SubscriptionBanner } from "@/features/billing/components/subscription-banner";

export default function DashboardLayout({ children }: PropsWithChildren) {
  return (
    // Alto fijo a la ventana: el menú y la barra superior quedan quietos y solo se desplaza el contenido de la tarjeta.
    <SidebarProvider className="h-svh overflow-hidden">
      <AppSidebar />
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-10 shrink-0 items-center gap-2 border-b px-2 md:px-3">
          <SidebarTrigger className="-ml-1" />
          <div className="ml-auto flex items-center gap-0.5">
            <HelpButton />
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>
        <SubscriptionBanner />
        <main className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 md:p-6"><AccessGate><PageTransition>{children}</PageTransition></AccessGate></main>
      </SidebarInset>
    </SidebarProvider>
  );
}
