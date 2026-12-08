import { apiFetch, readJson as json } from "@/lib/api";
import type { AccessScope, Catalog, RoleDto, RolesPayload } from "../types";


const rolesBase = (scope: AccessScope, farmId: string) =>
  scope === "admin" ? `/admin/farms/${farmId}/roles` : `/farms/${farmId}/roles`;

export const getCatalog = async (): Promise<Catalog> => json(await apiFetch("/admin/catalog"));

export const getRoles = async (scope: AccessScope, farmId: string): Promise<RolesPayload> =>
  json(await apiFetch(rolesBase(scope, farmId)));

export type RoleInput = { name: string; description?: string | null; permissions: string[]; isAdmin?: boolean };

export const createRole = async (scope: AccessScope, farmId: string, body: RoleInput): Promise<RoleDto> =>
  json(await apiFetch(rolesBase(scope, farmId), { method: "POST", json: body }));

export const updateRole = async (scope: AccessScope, farmId: string, id: string, body: Partial<RoleInput>): Promise<RoleDto> =>
  json(await apiFetch(`${rolesBase(scope, farmId)}/${id}`, { method: "PATCH", json: body }));

export const deleteRole = async (scope: AccessScope, farmId: string, id: string): Promise<void> =>
  json(await apiFetch(`${rolesBase(scope, farmId)}/${id}`, { method: "DELETE" }));

export const getFarmModules = async (farmId: string): Promise<{ modules: string[] }> =>
  json(await apiFetch(`/admin/farms/${farmId}/modules`));

export const setFarmModules = async (farmId: string, modules: string[]): Promise<{ modules: string[] }> =>
  json(await apiFetch(`/admin/farms/${farmId}/modules`, { method: "PUT", json: { modules } }));

export type FeaturePanel = {
  modules: { key: string; label: string; description: string; core: boolean; dependsOn: string[]; on: boolean }[];
  features: { key: string; module: string; label: string; description: string; requires: string | null; basic: boolean; on: boolean }[];
};

const featuresPath = (scope: AccessScope, farmId: string) =>
  scope === "admin" ? `/admin/farms/${farmId}/features` : `/farms/${farmId}/features`;

export const getFeaturePanel = async (scope: AccessScope, farmId: string): Promise<FeaturePanel> =>
  json(await apiFetch(featuresPath(scope, farmId)));

export const saveFeaturePanel = async (scope: AccessScope, farmId: string, body: { offModules: string[]; off: string[] }): Promise<FeaturePanel> =>
  json(await apiFetch(featuresPath(scope, farmId), { method: "PATCH", json: body }));
