import { createBrowserRouter, RouterProvider } from "react-router";
import { App as AntApp } from "antd";
import OntologyListPage from "./pages/OntologyListPage";
import OntologyCompetenciesPage from "./pages/OntologyCompetenciesPage";
import ModelSettingsPage from "./pages/ModelSettingsPage";
import TokenPage from "./pages/TokenPage";

const router = createBrowserRouter([
  { path: "/", element: <OntologyListPage /> },
  { path: "/ontologies/:id", element: <OntologyCompetenciesPage /> },
  { path: "/settings", element: <ModelSettingsPage /> },
  { path: "/token", element: <TokenPage /> },
]);

export default function App() {
  return (
    <AntApp>
      <RouterProvider router={router} />
    </AntApp>
  );
}
