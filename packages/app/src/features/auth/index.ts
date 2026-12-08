export { AuthProvider, useAuth } from './components/auth-provider';
export { needsFarmSelection, canSwitchFarm } from './lib/farm-rules';
export { canPerform, hasModule, isFeatureOn, ROLE_LABELS } from './lib/role-permissions';
export type { ActionKey } from './lib/role-permissions';
export { useActiveRole, useActiveRoleNames } from './lib/use-active-role';
export type { SessionUser, MembershipDto, FarmRole, LoginSuccess } from './types';
