import { apiFetch } from "./client";
import type { Ontology, OntologyLists, OntologyModel } from "../types/api";

export function getOntologyModels(compatibleOnly = false): Promise<OntologyModel[]> {
  const query = compatibleOnly ? "?compatible=true" : "";
  return apiFetch<OntologyModel[]>(`/api/ontology-models/${query}`);
}

export function getOntologies(modelNames: string[]): Promise<OntologyLists> {
  const query = modelNames.length
    ? `?models=${modelNames.map((name) => encodeURIComponent(name)).join(",")}`
    : "";
  return apiFetch<OntologyLists>(`/api/ontologies/${query}`);
}

export function getOntology(id: string): Promise<Ontology> {
  return apiFetch<Ontology>(`/api/ontologies/${id}/`);
}
