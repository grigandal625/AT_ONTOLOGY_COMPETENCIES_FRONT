import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { ApiError, getErrorMessage } from "../api/client";
import {
  copyCompetences,
  createCompetence,
  deleteCompetence,
  getCompetences,
  updateCompetence,
} from "../api/competencies";
import type {
  CompetenceNode,
  CompetencePayload,
  CompetencesTreeResponse,
  CopyCompetencesResponse,
  Ontology,
} from "../types/api";

interface CompetenciesState {
  ontology: Ontology | null;
  tree: CompetenceNode[];
  expandedKeys: string[];
  expandedInitialized: boolean;
  loading: boolean;
  error: string | null;
  mutationLoading: boolean;
}

const initialState: CompetenciesState = {
  ontology: null,
  tree: [],
  expandedKeys: [],
  expandedInitialized: false,
  loading: false,
  error: null,
  mutationLoading: false,
};

export const fetchCompetences = createAsyncThunk<CompetencesTreeResponse, string>(
  "competencies/fetch",
  async (ontologyId) => getCompetences(ontologyId),
);

export const createCompetenceThunk = createAsyncThunk<
  CompetenceNode,
  { ontologyId: string; data: CompetencePayload }
>("competencies/create", async ({ ontologyId, data }) => createCompetence(ontologyId, data));

export const updateCompetenceThunk = createAsyncThunk<
  CompetenceNode,
  {
    ontologyId: string;
    competenceId: string;
    data: Partial<Pick<CompetencePayload, "code" | "description">>;
  }
>("competencies/update", async ({ ontologyId, competenceId, data }) =>
  updateCompetence(ontologyId, competenceId, data),
);

export const deleteCompetenceThunk = createAsyncThunk<
  void,
  { ontologyId: string; competenceId: string }
>("competencies/delete", async ({ ontologyId, competenceId }) => {
  await deleteCompetence(ontologyId, competenceId);
});

export const copyCompetencesThunk = createAsyncThunk<
  CopyCompetencesResponse,
  { ontologyId: string; sourceOntologyId: string; competenceIds: string[] }
>("competencies/copy", async ({ ontologyId, sourceOntologyId, competenceIds }) =>
  copyCompetences(ontologyId, {
    source_ontology_id: sourceOntologyId,
    competence_ids: competenceIds,
  }),
);

function rejectMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return getErrorMessage(error);
}

function collectParentIds(nodes: CompetenceNode[]): string[] {
  const result: string[] = [];
  for (const node of nodes) {
    if (node.children && node.children.length > 0) {
      result.push(node.id);
      result.push(...collectParentIds(node.children));
    }
  }
  return result;
}

function compareNodes(a: CompetenceNode, b: CompetenceNode): number {
  const aCode = (a.code || "").toLowerCase();
  const bCode = (b.code || "").toLowerCase();
  if (aCode !== bCode) {
    return aCode < bCode ? -1 : 1;
  }
  const aName = (a.name || "").toLowerCase();
  const bName = (b.name || "").toLowerCase();
  if (aName !== bName) {
    return aName < bName ? -1 : 1;
  }
  if (a.id !== b.id) {
    return a.id < b.id ? -1 : 1;
  }
  return 0;
}

function sortTree(nodes: CompetenceNode[]): CompetenceNode[] {
  return nodes
    .map((node) => {
      const children = sortTree(node.children ?? []);
      const normalized: CompetenceNode = { ...node };
      if (children.length > 0) {
        normalized.children = children;
      } else {
        delete normalized.children;
      }
      return normalized;
    })
    .sort(compareNodes);
}

function insertRootNode(nodes: CompetenceNode[], node: CompetenceNode): CompetenceNode[] {
  return sortTree([...nodes, node]);
}

function insertChildNode(
  nodes: CompetenceNode[],
  parentId: string,
  node: CompetenceNode,
): { nodes: CompetenceNode[]; inserted: boolean } {
  let inserted = false;
  const next = nodes.map((current) => {
    if (current.id === parentId) {
      inserted = true;
      return {
        ...current,
        children: insertRootNode(current.children ?? [], node),
      };
    }
    const childResult = insertChildNode(current.children ?? [], parentId, node);
    if (childResult.inserted) {
      inserted = true;
      return { ...current, children: childResult.nodes };
    }
    return current;
  });
  return { nodes: next, inserted };
}

function insertNode(tree: CompetenceNode[], node: CompetenceNode): CompetenceNode[] {
  const created: CompetenceNode = { ...node };
  if (!created.parent_id) {
    return insertRootNode(tree, created);
  }
  const result = insertChildNode(tree, created.parent_id, created);
  if (!result.inserted) {
    return insertRootNode(tree, created);
  }
  return result.nodes;
}

function updateNodeInTree(nodes: CompetenceNode[], updated: CompetenceNode): CompetenceNode[] {
  return sortTree(
    nodes.map((node) => {
      if (node.id === updated.id) {
        return {
          ...node,
          name: updated.name,
          label: updated.label,
          code: updated.code,
          description: updated.description,
          parent_id: updated.parent_id,
        };
      }
      const children = updateNodeInTree(node.children ?? [], updated);
      return { ...node, children };
    }),
  );
}

function detachNode(
  nodes: CompetenceNode[],
  targetId: string,
): { tree: CompetenceNode[]; node: CompetenceNode | null } {
  const holder: { node: CompetenceNode | null } = { node: null };
  const walk = (list: CompetenceNode[]): CompetenceNode[] => {
    const result: CompetenceNode[] = [];
    for (const node of list) {
      if (node.id === targetId) {
        holder.node = node;
        continue;
      }
      const children = walk(node.children ?? []);
      result.push({ ...node, children });
    }
    return result;
  };
  const cleaned = walk(nodes);
  return { tree: sortTree(cleaned), node: holder.node };
}

function moveNodeToParent(
  tree: CompetenceNode[],
  childId: string,
  parentId: string,
): CompetenceNode[] {
  const { tree: remaining, node } = detachNode(tree, childId);
  if (!node) {
    return tree;
  }
  const moved: CompetenceNode = { ...node, parent_id: parentId };
  const result = insertChildNode(remaining, parentId, moved);
  if (result.inserted) {
    return result.nodes;
  }
  return insertRootNode(remaining, { ...moved, parent_id: null });
}

function removeNodeWithLifting(
  nodes: CompetenceNode[],
  deletedId: string,
): { tree: CompetenceNode[]; parentId: string | null } {
  let removedParentId: string | null = null;
  const removeFrom = (list: CompetenceNode[]): CompetenceNode[] => {
    const result: CompetenceNode[] = [];
    for (const node of list) {
      if (node.id === deletedId) {
        removedParentId = node.parent_id;
        const lifted = (node.children ?? []).map((child) => ({
          ...child,
          parent_id: node.parent_id,
        }));
        result.push(...lifted);
        continue;
      }
      result.push({ ...node, children: removeFrom(node.children ?? []) });
    }
    return result;
  };
  return { tree: sortTree(removeFrom(nodes)), parentId: removedParentId };
}

const competenciesSlice = createSlice({
  name: "competencies",
  initialState,
  reducers: {
    clearCompetenciesError(state) {
      state.error = null;
    },
    setExpandedKeys(state, action: PayloadAction<string[]>) {
      state.expandedKeys = action.payload;
      state.expandedInitialized = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCompetences.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.ontology = null;
        state.tree = [];
        state.expandedKeys = [];
        state.expandedInitialized = false;
      })
      .addCase(fetchCompetences.fulfilled, (state, action) => {
        state.loading = false;
        state.ontology = action.payload.ontology;
        state.tree = sortTree(action.payload.tree);
        if (!state.expandedInitialized) {
          state.expandedKeys = collectParentIds(state.tree);
          state.expandedInitialized = true;
        }
      })
      .addCase(fetchCompetences.rejected, (state, action) => {
        state.loading = false;
        state.error = rejectMessage(action.error);
      })
      .addCase(createCompetenceThunk.pending, (state) => {
        state.mutationLoading = true;
      })
      .addCase(createCompetenceThunk.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.tree = insertNode(state.tree, action.payload);
        if (action.payload.parent_id && !state.expandedKeys.includes(action.payload.parent_id)) {
          state.expandedKeys.push(action.payload.parent_id);
        }
        state.expandedInitialized = true;
      })
      .addCase(createCompetenceThunk.rejected, (state) => {
        state.mutationLoading = false;
      })
      .addCase(updateCompetenceThunk.pending, (state) => {
        state.mutationLoading = true;
      })
      .addCase(updateCompetenceThunk.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.tree = updateNodeInTree(state.tree, action.payload);
      })
      .addCase(updateCompetenceThunk.rejected, (state) => {
        state.mutationLoading = false;
      })
      .addCase(deleteCompetenceThunk.pending, (state) => {
        state.mutationLoading = true;
      })
      .addCase(deleteCompetenceThunk.fulfilled, (state, action) => {
        state.mutationLoading = false;
        const deletedId = action.meta.arg.competenceId;
        const { tree, parentId } = removeNodeWithLifting(state.tree, deletedId);
        state.tree = tree;
        state.expandedKeys = state.expandedKeys.filter((key) => key !== deletedId);
        if (parentId && !state.expandedKeys.includes(parentId)) {
          state.expandedKeys.push(parentId);
        }
      })
      .addCase(deleteCompetenceThunk.rejected, (state) => {
        state.mutationLoading = false;
      })
      .addCase(copyCompetencesThunk.pending, (state) => {
        state.mutationLoading = true;
      })
      .addCase(copyCompetencesThunk.fulfilled, (state, action) => {
        state.mutationLoading = false;
        const newIds = new Set<string>();
        for (const node of action.payload.competencies) {
          state.tree = insertNode(state.tree, node);
          newIds.add(node.id);
          if (node.parent_id && !state.expandedKeys.includes(node.parent_id)) {
            state.expandedKeys.push(node.parent_id);
          }
        }
        for (const link of action.payload.links ?? []) {
          if (!newIds.has(link.child_id)) {
            state.tree = moveNodeToParent(state.tree, link.child_id, link.parent_id);
          }
          if (!state.expandedKeys.includes(link.parent_id)) {
            state.expandedKeys.push(link.parent_id);
          }
        }
        state.expandedInitialized = true;
      })
      .addCase(copyCompetencesThunk.rejected, (state) => {
        state.mutationLoading = false;
      });
  },
});

export const { clearCompetenciesError, setExpandedKeys } = competenciesSlice.actions;
export default competenciesSlice.reducer;
