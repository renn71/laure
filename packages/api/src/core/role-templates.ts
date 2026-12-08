import type { FarmRole } from "@greeet/database";

export type RoleTemplate = {
  key: string;
  name: string;
  description: string;
  isAdmin: boolean;
  /** Equivalencia con el enum FarmRole antiguo (compatibilidad con la app y datos previos). */
  legacyRole: FarmRole | null;
  /** Se crea automáticamente en cada granja. */
  seed: boolean;
  permissions: string[];
};

export const ROLE_TEMPLATES: RoleTemplate[] = [
  {
    key: "admin",
    name: "Administrador",
    description: "Acceso total a los módulos de la granja.",
    isAdmin: true,
    legacyRole: "FARM_ADMIN",
    seed: true,
    permissions: [],
  },
  {
    key: "caretaker",
    name: "Cuidador",
    description: "Trabajo diario en galpones: animales, lotes, pesajes, alimento y observaciones.",
    isAdmin: false,
    legacyRole: "CARETAKER",
    seed: true,
    permissions: [
      "animals.view", "animals.create", "animals.edit", "animals.weigh", "animals.move", "animals.cycles", "animals.discard",
      "batches.view", "batches.create", "batches.edit", "batches.weigh", "batches.transfer",
      "infrastructure.view",
      "observations.view", "observations.create",
      "tasks.view", "tasks.complete",
      "warehouse.feed",
      "biosecurity.view", "biosecurity.record",
    ],
  },
  {
    key: "veterinarian",
    name: "Veterinario",
    description: "Sanidad: tratamientos, calendario sanitario y seguimiento de animales y lotes.",
    isAdmin: false,
    legacyRole: "VETERINARIAN",
    seed: true,
    permissions: [
      "animals.view", "animals.weigh", "animals.discard", "animals.cycles",
      "batches.view", "batches.weigh",
      "infrastructure.view",
      "observations.view", "observations.create",
      "medicine.view", "medicine.treat", "medicine.manage",
      "warehouse.view",
      "tasks.view", "tasks.complete",
      "reports.view",
      "biosecurity.view", "biosecurity.record", "biosecurity.manage",
    ],
  },
  {
    key: "security",
    name: "Seguridad",
    description: "Registra observaciones y completa tareas.",
    isAdmin: false,
    legacyRole: "SECURITY",
    seed: true,
    permissions: ["observations.view", "observations.create", "tasks.view", "tasks.complete", "biosecurity.view", "biosecurity.record"],
  },
  {
    key: "warehouse",
    name: "Almacén",
    description: "Inventario de insumos, medicinas y alimento.",
    isAdmin: false,
    legacyRole: "WAREHOUSE",
    seed: true,
    permissions: ["warehouse.view", "warehouse.feed", "warehouse.manage", "medicine.view", "tasks.view", "tasks.complete"],
  },
  {
    key: "sales",
    name: "Encargado de ventas",
    description: "Clientes, pedidos, despachos y cobros.",
    isAdmin: false,
    legacyRole: null,
    seed: false,
    permissions: [
      "sales.view", "sales.create", "sales.edit", "sales.settle",
      "batches.view", "animals.view", "reports.view", "tasks.view", "tasks.complete",
    ],
  },
  {
    key: "accountant",
    name: "Contador",
    description: "Finanzas y reportes en modo consulta y registro contable.",
    isAdmin: false,
    legacyRole: null,
    seed: false,
    permissions: ["finance.view", "finance.manage", "sales.view", "reports.view", "tasks.view", "tasks.complete"],
  },
];
