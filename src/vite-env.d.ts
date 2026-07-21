/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Point this at your backend. Leave empty to use the mock. */
  readonly VITE_API_URL?: string;
  /** Show the chaos panel in a production build. */
  readonly VITE_ENABLE_CHAOS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
