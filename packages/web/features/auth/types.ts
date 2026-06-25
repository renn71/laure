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

export type MeResponse = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  platformLevel: string | null;
  activeFarmId: string | null;
  activeFarm: { id: string; name: string } | null;
  memberships: MembershipDto[];
};

export type FarmMembershipRowDto = {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: FarmRole;
  isActive: boolean;
  createdAt: string;
};
