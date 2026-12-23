import { apiFetch } from "./client";
import type {
  CompetenceNode,
  CompetencePayload,
  CompetencesTreeResponse,
  CopyCompetencesPayload,
  CopyCompetencesResponse,
} from "../types/api";

export function getCompetences(ontologyId: string): Promise<CompetencesTreeResponse> {
  return apiFetch<CompetencesTreeResponse>(`/api/ontologies/${ontologyId}/competencies/`);
}

export function createCompetence(
  ontologyId: string,
  payload: CompetencePayload,
): Promise<CompetenceNode> {
  return apiFetch<CompetenceNode>(`/api/ontologies/${ontologyId}/competencies/`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCompetence(
  ontologyId: string,
  competenceId: string,
  payload: Partial<Pick<CompetencePayload, "code" | "description">>,
): Promise<CompetenceNode> {
  return apiFetch<CompetenceNode>(
    `/api/ontologies/${ontologyId}/competencies/${competenceId}/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export function deleteCompetence(ontologyId: string, competenceId: string): Promise<void> {
  return apiFetch<void>(`/api/ontologies/${ontologyId}/competencies/${competenceId}/`, {
    method: "DELETE",
  });
}

export function copyCompetences(
  ontologyId: string,
  payload: CopyCompetencesPayload,
): Promise<CopyCompetencesResponse> {
  return apiFetch<CopyCompetencesResponse>(
    `/api/ontologies/${ontologyId}/competencies/copy/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
