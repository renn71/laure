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

/** Módulos y permisos efectivos en la granja activa (suma de los roles del usuario). */
export type SessionAccess = {
  isAdmin: boolean;
  modules: string[];
  features?: Record<string, boolean>;
  permissions: string[];
  roles: { id: string; name: string }[];
};

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  platformLevel: string | null;
  activeFarmId: string | null;
  activeFarm: { id: string; name: string } | null;
  memberships: MembershipDto[];
  access?: SessionAccess | null;
};

export type LoginSuccess = {
  accessToken: string;
  tokenType: string;
  user: SessionUser;
};
