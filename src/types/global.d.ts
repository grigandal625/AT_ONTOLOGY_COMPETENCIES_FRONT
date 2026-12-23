declare global {
  interface Window {
    env?: {
      API_PROTOCOL?: string;
      API_HOST?: string;
      API_PORT?: string;
    };
  }

  interface ImportMetaEnv {
    readonly VITE_API_PROTOCOL?: string;
    readonly VITE_API_HOST?: string;
    readonly VITE_API_PORT?: string;
  }
}

export {};
