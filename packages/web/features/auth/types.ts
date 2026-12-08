/** GET /auth/me and related DTOs (camelCase, English field names). */

export type FarmRole =
  | "FARM_ADMIN"
  | "CARETAKER"
  | "VETERINARIAN"
  | "SECURITY"
  | "WAREHOUSE";

export type MembershipDto = {
  id: string;
  farmId: string;
  farmName: string;
  role: FarmRole;
  isActive: boolean;
};

/** Módulos y permisos efectivos del usuario en su granja activa (los calcula la API a partir de sus roles). */
export type AccessDto = {
  isAdmin: boolean;
  modules: string[];
  features?: Record<string, boolean>;
  permissions: string[];
  roles: { id: string; name: string }[];
};

export type MeResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  platformLevel: string | null;
  activeFarmId: string | null;
  activeFarm: { id: string; name: string } | null;
  memberships: MembershipDto[];
  /** null para el superadmin o sin granja activa. */
  access?: AccessDto | null;
};

export type FarmMembershipRowDto = {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: FarmRole;
  roles: { id: string; name: string }[];
  isActive: boolean;
  createdAt: string;
};
