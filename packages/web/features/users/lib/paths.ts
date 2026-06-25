export type UsersCrudScope = "admin" | "tenant";

export function usersCollectionPath(scope: UsersCrudScope, farmId: string): string {
  return scope === "admin" ? `/admin/farms/${farmId}/users` : `/farms/${farmId}/users`;
}

export function farmMembershipPath(scope: UsersCrudScope, farmId: string, membershipId: string): string {
  return `${usersCollectionPath(scope, farmId)}/${membershipId}`;
}
