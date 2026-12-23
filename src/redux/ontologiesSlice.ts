import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { ApiError, getErrorMessage } from "../api/client";
import { getOntologies, getOntologyModels } from "../api/ontologies";
import type { Ontology, OntologyModel } from "../types/api";

interface OntologiesState {
  models: OntologyModel[];
  publicOntologies: Ontology[];
  personalOntologies: Ontology[];
  selectedModelNames: string[];
  loading: boolean;
  error: string | null;
}

const initialState: OntologiesState = {
  models: [],
  publicOntologies: [],
  personalOntologies: [],
  selectedModelNames: [],
  loading: false,
  error: null,
};

export const fetchModels = createAsyncThunk<OntologyModel[], void>(
  "ontologies/fetchModels",
  async () => getOntologyModels(false),
);

export const fetchOntologies = createAsyncThunk<
  { public: Ontology[]; personal: Ontology[] },
  string[]
>("ontologies/fetchOntologies", async (modelNames) => getOntologies(modelNames));

function rejectMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return getErrorMessage(error);
}

const ontologiesSlice = createSlice({
  name: "ontologies",
  initialState,
  reducers: {
    setSelectedModelNames(state, action: PayloadAction<string[]>) {
      state.selectedModelNames = action.payload;
    },
    clearOntologiesError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchModels.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchModels.fulfilled, (state, action) => {
        state.loading = false;
        state.models = action.payload;
        if (state.selectedModelNames.length === 0) {
          state.selectedModelNames = action.payload
            .filter((model) => model.compatible)
            .map((model) => model.name);
        }
      })
      .addCase(fetchModels.rejected, (state, action) => {
        state.loading = false;
        state.error = rejectMessage(action.error);
      })
      .addCase(fetchOntologies.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchOntologies.fulfilled, (state, action) => {
        state.loading = false;
        state.publicOntologies = action.payload.public;
        state.personalOntologies = action.payload.personal;
      })
      .addCase(fetchOntologies.rejected, (state, action) => {
        state.loading = false;
        state.error = rejectMessage(action.error);
      });
  },
});

export const { setSelectedModelNames, clearOntologiesError } = ontologiesSlice.actions;
export default ontologiesSlice.reducer;
