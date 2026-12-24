import { MODULES, effectiveModules } from "./modules.js";

/**
 * Interruptores por granja: cada una usa solo lo que necesita. Hay dos niveles:
 *   - módulos completos (los contratados se pueden apagar y volver a encender),
 *   - funciones de detalle dentro de un módulo.
 * `Farm.featureSettings` guarda solo lo apagado, así lo nuevo llega encendido. Apagar nunca borra datos.
 * Este archivo es puro (sin base de datos).
 *
 * Para agregar una función: una entrada aquí, su chequeo en la API (`blocks` o `featureOn`) y en la web
 * (`ROUTE_FEATURES` o `isOn`).
 */

export type FeatureDef = {
  key: string;
  /** Módulo que la contiene; "general" no depende de ninguno. */
  module: string;
  label: string;
  /** Qué hace, escrito para quien decide si la usa. */
  description: string;
  /** Sigue encendida con "Solo lo básico" (protege algo importante o es la forma simple de hacerlo). */
  basic?: boolean;
  /** Otra función que debe estar encendida. */
  requires?: string;
  /** Rutas de escritura (tras `/farms/:farmId/`) que la API rechaza cuando está apagada. */
  blocks?: RegExp[];
};

export const FEATURES: FeatureDef[] = [
  { key: "lots", module: "warehouse", label: "Lotes y vencimientos", description: "Número de lote y fecha de vencimiento en compras y entradas, avisos de vencimiento y bloqueo de producto vencido. Apagado: solo cantidades.", blocks: [/^inventory-lots/] },
  { key: "multiWarehouse", module: "warehouse", label: "Varios almacenes", description: "Más de un almacén y transferencias entre ellos. Apagado: un solo almacén.", blocks: [/^warehouses$/, /^warehouses\/transfers$/] },
  { key: "counts", module: "warehouse", label: "Conteos físicos", description: "Conteo de almacén con diferencias contra el sistema.", blocks: [/^warehouses\/counts$/] },
  { key: "reorder", module: "warehouse", label: "Sugerencia de reposición", description: "Cuánto pedir de cada insumo según el consumo." },
  { key: "feedBags", module: "warehouse", label: "Alimento por bolsas", description: "Bolsas abiertas y consumo diario por corral o lote. Apagado: el alimento es un insumo más.", blocks: [/^food(\/|$)/] },
  { key: "ration", module: "warehouse", label: "Ración esperada y real", description: "Compara lo que comió cada lote con la ración de referencia.", requires: "feedBags" },

  { key: "withdrawal", module: "medicine", basic: true, label: "Tiempo de retiro", description: "Impide vender animales con retiro pendiente después de un tratamiento. SENASAG exige controlarlo: apágalo solo si lo llevan por otro lado." },
  { key: "treatmentPlans", module: "medicine", label: "Tratamientos programados y receta", description: "Varias dosis con recordatorio y receta imprimible.", blocks: [/^treatment-plans$/] },
  { key: "healthCalendar", module: "medicine", label: "Calendario sanitario", description: "Vacunas y desparasitaciones que generan tareas solas.", blocks: [/^health-protocols/] },
  { key: "diagnosis", module: "medicine", label: "Guía de diagnóstico", description: "Consulta de síntomas y enfermedades." },

  { key: "serviceGroups", module: "animals", label: "Grupos de servicio", description: "Agrupa las madres servidas la misma semana." },
  { key: "litterTasks", module: "animals", label: "Avisos de hierro y castración", description: "Crea la tarea de cada camada en su día." },
  { key: "quarantine", module: "animals", label: "Cuarentena de lo comprado", description: "Lo comprado fuera no se puede vender durante la cuarentena." },
  { key: "weighing", module: "batches", label: "Recordatorios de pesaje", description: "Avisa cuando un lote lleva tiempo sin pesarse." },

  { key: "quickSale", module: "sales", basic: true, label: "Venta simple", description: "Vender en un paso: cuántos, de qué lote, precio y si ya se cobró.", blocks: [/^sales\/quick$/] },
  { key: "fullSales", module: "sales", label: "Pedidos, despachos y liquidaciones", description: "Flujo completo con pedido, guía GMA y liquidación del matadero. Apagado: no se crean pedidos nuevos (los que están en curso se pueden terminar).", blocks: [/^sales-orders$/] },

  { key: "purchaseOrders", module: "finance", label: "Pedidos de compra", description: "Registrar lo pedido y recibirlo después. Apagado: la compra entra directo." },
  { key: "cash", module: "finance", label: "Caja y bancos", description: "Saldos de cajas y cuentas, y traspasos." },
  { key: "debts", module: "finance", label: "Cuentas por pagar y cobrar", description: "Deudas pendientes y su antigüedad." },
  { key: "senasag", module: "reports", label: "Reportes SENASAG", description: "Altas y bajas, libro sanitario y registro de servicios." },

  { key: "visitAutoExit", module: "biosecurity", label: "Cierre de visitas al terminar el día", description: "Avisa a las 18:00 si alguien sigue dentro y, pasada la medianoche, cierra las visitas sin salida (quedan marcadas como cierre automático)." },

  { key: "pushTasks", module: "tasks", label: "Tareas al celular", description: "Aviso al teléfono cuando a alguien le asignan una tarea y un resumen cada mañana con lo que le toca hoy." },
  { key: "pushAlerts", module: "general", basic: true, label: "Alertas urgentes al celular", description: "Aviso al teléfono de los administradores ante alertas graves, y también del veterinario cuando hay una sospecha de enfermedad o muertes en una camada." },
  { key: "photos", module: "general", label: "Fotos", description: "Adjuntar fotos a observaciones y tratamientos.", blocks: [/^photos$/] },
  { key: "gettingStarted", module: "general", basic: true, label: "Primeros pasos", description: "Lista en el inicio con lo que falta cargar al empezar. Se va sola cuando está todo." },
];

export const FEATURE_KEYS = FEATURES.map((f) => f.key);

export type FeatureSettings = { offModules: string[]; off: string[] };

export function resolveFeatureSettings(stored: unknown): FeatureSettings {
  const o = (stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {}) as Record<string, unknown>;
  const list = (v: unknown, known: string[]) => (Array.isArray(v) ? known.filter((k) => v.includes(k)) : []);
  return {
    offModules: list(o.offModules, MODULES.filter((m) => !m.core).map((m) => m.key)),
    off: list(o.off, FEATURE_KEYS),
  };
}

/** Módulos en uso: los contratados menos los apagados por la granja (y los que dependen de un apagado). */
export function activeModules(enabledModules: unknown, settings: FeatureSettings): string[] {
  const on = new Set(effectiveModules(enabledModules).filter((k) => !settings.offModules.includes(k)));
  for (let changed = true; changed; ) {
    changed = false;
    for (const m of MODULES) {
      if (on.has(m.key) && (m.dependsOn ?? []).some((d) => !on.has(d))) {
        on.delete(m.key);
        changed = true;
      }
    }
  }
  return MODULES.map((m) => m.key).filter((k) => on.has(k));
}

/** Estado efectivo de cada función. */
export function featureState(modules: string[], settings: FeatureSettings): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const f of FEATURES) {
    state[f.key] =
      !settings.off.includes(f.key) &&
      (f.module === "general" || modules.includes(f.module)) &&
      // Las requeridas van antes en la lista.
      (!f.requires || state[f.requires] === true);
  }
  return state;
}

/** Función apagada que impide esa escritura, si la hay. */
export function blockingFeature(path: string, state: Record<string, boolean>): FeatureDef | undefined {
  const clean = path.replace(/\/+$/, "");
  return FEATURES.find((f) => !state[f.key] && f.blocks?.some((re) => re.test(clean)));
}
