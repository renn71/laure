export type CatalogPermission = { key: string; action: string; label: string };

/** Una pantalla del menú y lo que se puede hacer en ella. */
export type CatalogView = { key: string; label: string; permissions: CatalogPermission[] };

export type CatalogModule = {
  key: string;
  label: string;
  description: string;
  group: "produccion" | "salud" | "comercial" | "sistema";
  core: boolean;
  defaultEnabled: boolean;
  dependsOn: string[];
  views: CatalogView[];
  permissions: CatalogPermission[];
};

export type RoleTemplate = { key: string; name: string; description: string; isAdmin: boolean; permissions: string[] };

export type RoleDto = {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  isAdmin: boolean;
  isSystem: boolean;
  members: number;
};

export type RolesPayload = {
  roles: RoleDto[];
  /** Claves de los módulos activos de la granja. */
  enabledModules: string[];
  /** Catálogo de los módulos activos con sus permisos. */
  modules: CatalogModule[];
  templates: RoleTemplate[];
};

export type Catalog = { modules: CatalogModule[]; templates: RoleTemplate[] };

/** `admin` = superadmin opera cualquier granja; `tenant` = administrador de su granja activa. */
export type AccessScope = "admin" | "tenant";

export const GROUP_LABELS: Record<CatalogModule["group"], string> = {
  produccion: "Producción",
  salud: "Salud e insumos",
  comercial: "Comercial",
  sistema: "Sistema",
};
