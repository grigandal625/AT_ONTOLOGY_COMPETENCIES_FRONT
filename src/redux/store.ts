import { configureStore } from "@reduxjs/toolkit";
import competenciesReducer from "./competenciesSlice";
import ontologiesReducer from "./ontologiesSlice";

const store = configureStore({
  reducer: {
    ontologies: ontologiesReducer,
    competencies: competenciesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
