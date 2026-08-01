/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_YAHOO_CLIENT_ID: string;
  readonly VITE_YAHOO_REDIRECT_URI: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
