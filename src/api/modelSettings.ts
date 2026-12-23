import { apiFetch } from "./client";
import type {
  ModelSettings,
  ModelSettingsDefaults,
  SaveModelSettingsData,
} from "../types/api";

export function getModelSettings(): Promise<ModelSettings[]> {
  return apiFetch<ModelSettings[]>("/api/ontology-model-settings/");
}

export function getModelSettingsDefaults(): Promise<ModelSettingsDefaults> {
  return apiFetch<ModelSettingsDefaults>("/api/ontology-model-settings/defaults/");
}

export function createModelSettings(data: SaveModelSettingsData): Promise<ModelSettings> {
  return apiFetch<ModelSettings>("/api/ontology-model-settings/", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateModelSettings(
  id: string,
  data: SaveModelSettingsData,
): Promise<ModelSettings> {
  return apiFetch<ModelSettings>(`/api/ontology-model-settings/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteModelSettings(id: string): Promise<void> {
  return apiFetch<void>(`/api/ontology-model-settings/${id}/`, { method: "DELETE" });
}

export function getVertexTypeOptions(modelId: string): Promise<string[]> {
  return apiFetch<string[]>(`/api/ontology-models/${modelId}/vertex-types/`);
}

export function getRelationshipTypeOptions(modelId: string): Promise<string[]> {
  return apiFetch<string[]>(`/api/ontology-models/${modelId}/relationship-types/`);
}

export function getTypePropertyOptions(modelId: string, typeName: string): Promise<string[]> {
  return apiFetch<string[]>(
    `/api/ontology-models/${modelId}/properties/?type_name=${encodeURIComponent(typeName)}`,
  );
}
