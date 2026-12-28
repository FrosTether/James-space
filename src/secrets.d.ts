// Secrets and optional bindings that wrangler types cannot infer from wrangler.toml.
// Bindings themselves stay in the generated Env interface.
// DB is generated as required; keep it optional here so local tests can omit it
// and the Worker can fall back to KV or memory.
interface Env {
  DB?: D1Database;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_PASSWORD_HASH?: string;
  SESSION_SECRET?: string;
  SETUP_TOKEN?: string;
  KV?: KVNamespace;
}
