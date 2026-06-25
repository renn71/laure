"use client";

import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  GraduationCap,
  Layers,
  LogOut,
  Building2,
  Users,
  UsersRound,
  ClipboardList,
  CalendarRange,
  UserCircle,
  FileEdit,
  FileBarChart,
  Bug,
  Settings,
  ShieldCheck,
  MessageSquare,
  BookMarked,
  HelpCircle,
  PlayCircle,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/stores/auth.store";
import { hasNavigationAccess } from "@/common/config/role-permissions";

const allNavigation = [
  {
    title: "Dashboard",
    url: "/institutions", // superadmin home; profesor uses /teacher-subjects
    icon: LayoutDashboard,
    key: "dashboard",
  },
  {
    title: "Instituciones",
    url: "/institutions",
    icon: Building2,
    key: "institutions",
    group: "configuration",
  },
  {
    title: "Gestión Académica",
    url: "/academic-periods",
    icon: Calendar,
    key: "academic-periods",
    group: "configuration",
  },
  {
    title: "Períodos",
    url: "/periods",
    icon: CalendarRange,
    key: "periods",
    group: "configuration",
  },
  {
    title: "Niveles",
    url: "/levels",
    icon: Layers,
    key: "levels",
    group: "configuration",
  },

  {
    title: "Grados",
    url: "/grades",
    icon: GraduationCap,
    key: "grades",
    group: "configuration",
  },
  {
    title: "Materias",
    url: "/subjects",
    icon: BookOpen,
    key: "subjects",
    group: "configuration",
  },
  {
    title: "Profesores",
    url: "/teachers",
    icon: Users,
    key: "teachers",
    group: "configuration",
  },
  {
    title: "Sugerencias",
    url: "/feedback/all",
    icon: Bug,
    key: "feedback-admin",
    group: "configuration",
  },
  {
    title: "Profesores",
    url: "/institution/teachers",
    icon: Users,
    key: "institution-teachers",
    group: "institution",
  },
  {
    title: "Estudiantes",
    url: "/institution/students",
    icon: UserCircle,
    key: "institution-students",
    group: "institution",
  },
  {
    title: "Gestión Académica",
    url: "/institution/academic-periods",
    icon: Calendar,
    key: "institution-periods",
    group: "institution",
  },

  {
    title: "Estudiantes",
    url: "/course-students",
    icon: UsersRound,
    key: "course-students",
  },
  {
    title: "Asistencia",
    url: "/attendance",
    icon: ClipboardList,
    key: "attendance",
  },
  {
    title: "Actividades",
    url: "/activities",
    icon: FileEdit,
    key: "activities",
  },
  {
    title: "Calendario",
    url: "/calendar",
    icon: Calendar,
    key: "calendar",
  },
  {
    title: "Configuración",
    url: "/teacher-subjects/settings?tab=configuracion",
    icon: Settings,
    key: "ajustes",
    professorGroup: "ajustes",
  },
  {
    title: "Asistencia",
    url: "/reports/attendance",
    icon: ClipboardList,
    key: "reports-attendance",
    group: "reports",
  },
  {
    title: "Calificaciones",
    url: "/reports/grades",
    icon: FileBarChart,
    key: "reports-grades",
    group: "reports",
  },
  {
    title: "Libreta",
    url: "/reports/libreta",
    icon: BookMarked,
    key: "reports-libreta",
    group: "reports",
  },
  {
    title: "Estadísticas",
    url: "/superadmin",
    icon: ShieldCheck,
    key: "superadmin-stats",
    group: "superadmin",
  },
  {
    title: "Usuarios",
    url: "/superadmin/users",
    icon: Users,
    key: "superadmin-users",
    group: "superadmin",
  },
  {
    title: "Feedbacks",
    url: "/superadmin/feedbacks",
    icon: MessageSquare,
    key: "superadmin-feedbacks",
    group: "superadmin",
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fullPath = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const { user, logout } = useAuthStore();
  const { isMobile, setOpenMobile, state: sidebarState } = useSidebar();
  const router = useRouter();
  const { resetTours } = useTourStore();
  const { startTour } = useAppTour();

  const userRole =
    (user as { rol?: string; role?: string })?.rol ||
    (user as { rol?: string; role?: string })?.role ||
    (user as { role?: string })?.role ||
    "";

  const isProfesor = userRole?.toLowerCase() === "profesor";
  const isInstitutionAdmin = userRole?.toLowerCase() === "admin";

  const navigation = allNavigation.filter((item) =>
    hasNavigationAccess(userRole, item.key)
  );

  const finalNavigation =
    navigation.length > 0
      ? navigation
      : user
        ? allNavigation.filter((item) => item.key === "dashboard")
        : [];

  const getItemGroup = (item: (typeof finalNavigation)[0]) => {
    if (isProfesor && "professorGroup" in item && item.professorGroup) {
      return item.professorGroup as string;
    }
    if (isInstitutionAdmin && "group" in item && item.group === "institution") {
      return "institution";
    }
    return item.group ?? "none";
  };

  const groupedNavigation = {
    none: finalNavigation.filter((item) => !getItemGroup(item) || getItemGroup(item) === "none"),
    configuration: finalNavigation.filter((item) => getItemGroup(item) === "configuration"),
    reports: finalNavigation.filter((item) => getItemGroup(item) === "reports"),
    ajustes: finalNavigation.filter((item) => getItemGroup(item) === "ajustes"),
    assignments: finalNavigation.filter((item) => getItemGroup(item) === "assignments"),
    institution: finalNavigation.filter((item) => getItemGroup(item) === "institution"),
    superadmin: finalNavigation.filter((item) => getItemGroup(item) === "superadmin"),
  };

  const getActiveItem = () => {
    const sortedNavigation = [...finalNavigation].sort(
      (a, b) => b.url.length - a.url.length
    );
    const exactMatch = sortedNavigation.find((item) => fullPath === item.url);
    if (exactMatch) return exactMatch;
    const tabParam = searchParams.get("tab");
    const tabMatch =
      pathname === "/teacher-subjects/settings" &&
      tabParam &&
      sortedNavigation.find((item) => item.url.includes(`tab=${tabParam}`));
    if (tabMatch) return tabMatch;
    const pathBaseMatch = sortedNavigation.find(
      (item) =>
        pathname === item.url.split("?")[0] && item.url.includes("?")
    );
    if (pathBaseMatch) return pathBaseMatch;
    return (
      sortedNavigation.find((item) =>
        pathname.startsWith(item.url.split("?")[0] + "/")
      ) || null
    );
  };

  const activeItem = getActiveItem();

  const getItemUrl = (item: (typeof finalNavigation)[0]) => {
    if (item.key === "dashboard" && isProfesor) {
      return "/dashboard";
    }
    if (item.key === "dashboard" && isInstitutionAdmin) {
      return "/institution/students";
    }
    return item.url;
  };

  const renderMenuItem = (item: (typeof finalNavigation)[0]) => {
    const url = getItemUrl(item);
    const isActive = activeItem?.url === item.url || pathname === url;
    return (
      <SidebarMenuItem key={`${item.key}-${item.url}`}>
        <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
          <Link
            href={url}
            onClick={() => {
              if (isMobile) {
                setOpenMobile(false);
              }
            }}
          >
            <item.icon />
            <span>{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  const handleLogout = () => {
    logout();
    window.location.href = "/";
  };

  const handleStartTour = () => {
    if (isMobile) setOpenMobile(false);
    resetTours();
    router.push("/teacher-subjects/settings?tab=asignaturas");
    setTimeout(() => startTour("settings"), 800);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          href="/dashboard"
          className="flex items-center justify-center px-2 mt-4 min-h-9"
        >
          <span className="text-xl font-bold ">
            {sidebarState === "collapsed" ? "sC" : "sCool"}
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {groupedNavigation.none.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent className="md:mt-5 mt-4">
              <SidebarMenu>
                {groupedNavigation.none.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groupedNavigation.configuration.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Configuración</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.configuration.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

   
        {groupedNavigation.assignments.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Asignaciones</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.assignments.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groupedNavigation.reports.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Reportes</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.reports.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
             {groupedNavigation.institution.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Mi Institución</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.institution.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groupedNavigation.ajustes.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Ajustes</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.ajustes.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {groupedNavigation.superadmin.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Superadmin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {groupedNavigation.superadmin.map(renderMenuItem)}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Ayuda y FAQs">
              <Link
                href="/help"
                onClick={() => isMobile && setOpenMobile(false)}
              >
                <HelpCircle className="h-4 w-4" />
                <span>Ayuda</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {/* <SidebarMenuItem>
            <SidebarMenuButton onClick={handleStartTour} tooltip="Tour guiado" className="cursor-pointer">
              <PlayCircle className="h-4 w-4" />
              <span>Tour guiado</span>
            </SidebarMenuButton>
          </SidebarMenuItem> */}
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Bugs y sugerencias">
              <Link
                href="/feedback"
                onClick={() => isMobile && setOpenMobile(false)}
              >
                <Bug className="h-4 w-4" />
                <span>Sugerencias</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            {typeof user === "object" &&
              user !== null &&
              "email" in user && (
                <div className="px-2 py-1 text-xs text-muted-foreground truncate">
                  {(user as { email?: string }).email ?? ""}
                </div>
              )}
            <SidebarMenuButton
              onClick={handleLogout}
              tooltip="Cerrar Sesión"
              className="cursor-pointer"
            >
              <LogOut />
              <span>Cerrar Sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
