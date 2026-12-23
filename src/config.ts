function envValue(value: string | undefined, placeholder: string): string | undefined {
  if (!value || value === placeholder) {
    return undefined;
  }
  return value;
}

const runtimeEnv = window.env;
const devEnv = import.meta.env.DEV ? import.meta.env : undefined;

const PROTOCOL =
  envValue(runtimeEnv?.API_PROTOCOL, "__API_PROTOCOL__") ??
  envValue(devEnv?.VITE_API_PROTOCOL, "") ??
  window.location.protocol.slice(0, -1);

const HOST =
  envValue(runtimeEnv?.API_HOST, "__API_HOST__") ??
  envValue(devEnv?.VITE_API_HOST, "") ??
  window.location.hostname;

const DEFAULT_PORT = PROTOCOL === "https" ? "443" : "80";
const PORT =
  envValue(runtimeEnv?.API_PORT, "__API_PORT__") ??
  envValue(devEnv?.VITE_API_PORT, "") ??
  (window.location.port || DEFAULT_PORT);

const PORT_PART =
  (PROTOCOL === "http" && PORT === "80") || (PROTOCOL === "https" && PORT === "443")
    ? ""
    : `:${PORT}`;

export const API_URL = `${PROTOCOL}://${HOST}${PORT_PART}`;
