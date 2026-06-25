"use client";

import { useCallback } from "react";
import { useTourStore } from "@/stores/tour.store";

export type TourId = "settings" | "activities" | "dashboard";

interface TourStep {
  element?: string;
  popover: {
    title: string;
    description: string;
    side?: "top" | "bottom" | "left" | "right";
    align?: "start" | "center" | "end";
  };
}

const TOUR_STEPS: Record<TourId, TourStep[]> = {
  settings: [
    {
      popover: {
        title: "¡Bienvenido a Ajustes!",
        description:
          "Aquí gestionas todo lo relacionado con tus asignaturas, estudiantes y configuración. Empecemos con un recorrido rápido.",
      },
    },
    {
      element: '[data-tour="tab-asignaturas"]',
      popover: {
        title: "Pestaña Asignaturas",
        description:
          "Aquí ves y administras todas tus asignaturas (cursos). Puedes crear nuevas, editar o eliminar las existentes.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="create-course-btn"]',
      popover: {
        title: "Crear asignatura",
        description:
          "Haz clic aquí para crear una nueva asignatura. Deberás ingresar el nombre, grado, institución y período académico.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="tab-estudiantes"]',
      popover: {
        title: "Pestaña Estudiantes",
        description:
          "En esta pestaña encontrarás todos los estudiantes. Puedes crear nuevos estudiantes y asignarlos a tus asignaturas.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="create-student-btn"]',
      popover: {
        title: "Crear estudiante",
        description:
          "Haz clic aquí para registrar un nuevo estudiante. Una vez creado, podrás asignarlo a cualquiera de tus asignaturas.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="add-students-to-course-btn"]',
      popover: {
        title: "Asignar estudiantes a la asignatura",
        description:
          "Con este botón puedes asignar estudiantes ya existentes a la asignatura seleccionada. Los estudiantes que agregues aparecerán en asistencia, actividades y reportes.",
        side: "bottom",
      },
    },
  ],
  activities: [
    {
      popover: {
        title: "Actividades de evaluación",
        description:
          "En esta sección creas y gestionas las actividades de evaluación de tu asignatura: exámenes, tareas, cuestionarios y más.",
      },
    },
    {
      element: '[data-tour="create-activity-btn"]',
      popover: {
        title: "Nueva actividad",
        description:
          "Haz clic aquí para crear una actividad. Puedes definir el nombre, tipo, categoría, fecha y estado (borrador, publicada, etc.).",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="activity-views"]',
      popover: {
        title: "Vistas de actividades",
        description:
          "Cambia entre vista de tabla, tarjetas o tablero Kanban según prefieras organizar tus actividades.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="period-filter"]',
      popover: {
        title: "Filtro de período",
        description:
          "Filtra las actividades por período para ver solo las del período actual.",
        side: "bottom",
      },
    },
  ],
  dashboard: [
    {
      popover: {
        title: "Tu Dashboard",
        description:
          "El Dashboard te muestra un resumen completo de tu asignatura: asistencia del día, actividades, calificaciones y estudiantes en riesgo.",
      },
    },
    {
      element: '[data-tour="course-selector"]',
      popover: {
        title: "Selector de asignatura",
        description:
          "Desde aquí puedes cambiar entre tus distintas asignaturas. Todo el contenido de la app se actualiza según la asignatura seleccionada.",
        side: "bottom",
      },
    },
    {
      element: '[data-tour="dashboard-summary"]',
      popover: {
        title: "Resumen del día",
        description:
          "Aquí ves de un vistazo: si tomaste asistencia hoy, cuántas actividades hay programadas y el promedio general de la clase.",
        side: "bottom",
      },
    },
  ],
};

export function useAppTour() {
  const { markTourSeen, seenTours } = useTourStore();

  const startTour = useCallback(
    async (tourId: TourId) => {
      const { driver } = await import("driver.js");
      const steps = TOUR_STEPS[tourId];

      const driverObj = driver({
        showProgress: true,
        progressText: "{{current}} de {{total}}",
        nextBtnText: "Siguiente →",
        prevBtnText: "← Anterior",
        doneBtnText: "¡Entendido!",
        animate: true,
        overlayOpacity: 0.5,
        smoothScroll: true,
        allowClose: true,
        steps: steps.map((step) => ({
          element: step.element,
          popover: {
            ...step.popover,
            side: step.popover.side ?? "bottom",
            align: step.popover.align ?? "center",
          },
        })),
        onDestroyStarted: () => {
          markTourSeen(tourId);
          driverObj.destroy();
        },
      });

      driverObj.drive();
    },
    [markTourSeen]
  );

  const hasSeen = useCallback(
    (tourId: TourId) => seenTours.includes(tourId),
    [seenTours]
  );

  return { startTour, hasSeen };
}
