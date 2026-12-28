import { hmacSign, hmacVerify, hashPassword, randomId, verifyPassword, verifyPlainPassword } from "./crypto";
import type { Session } from "./types";
import type { Store } from "./store";

export const SESSION_COOKIE = "james_session";
export const DEFAULT_ADMIN_EMAIL = "jamesguy41956@gmail.com";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_HASH_KEY = "admin_password_hash";

export type AuthConfig = {
  email: string;
  passwordConfigured: boolean;
  sessionSecret: string | null;
  setupTokenRequired: boolean;
  canSetup: boolean;
  setupBlockedReason: string | null;
};

export function adminEmail(env: Env): string {
  return (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

export function sessionSecret(env: Env): string | null {
  const secret = env.SESSION_SECRET?.trim();
  return secret ? secret : null;
}

export async function storedPasswordHash(store: Store): Promise<string | null> {
  return store.getSetting(PASSWORD_HASH_KEY);
}

export async function passwordIsConfigured(env: Env, store: Store): Promise<boolean> {
  if (env.ADMIN_PASSWORD_HASH?.trim() || env.ADMIN_PASSWORD) return true;
  return Boolean(await storedPasswordHash(store));
}

export async function describeAuth(
  env: Env,
  store: Store,
  request: Request,
): Promise<AuthConfig> {
  const configured = await passwordIsConfigured(env, store);
  const secret = sessionSecret(env);
  const host = new URL(request.url).hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  const setupToken = env.SETUP_TOKEN?.trim() || "";
  let canSetup = false;
  let setupBlockedReason: string | null = null;

  if (!configured) {
    if (!secret) {
      setupBlockedReason =
        "Set SESSION_SECRET as a Worker secret before creating the admin password.";
    } else if (setupToken) {
      canSetup = true;
    } else if (local) {
      canSetup = true;
    } else {
      setupBlockedReason =
        "No admin password is set. Add ADMIN_PASSWORD_HASH (preferred) or ADMIN_PASSWORD with wrangler secret put, or set SETUP_TOKEN and complete first-run setup.";
    }
  }

  return {
    email: adminEmail(env),
    passwordConfigured: configured,
    sessionSecret: secret,
    setupTokenRequired: Boolean(setupToken),
    canSetup,
    setupBlockedReason,
  };
}

export async function verifyAdminPassword(
  env: Env,
  store: Store,
  password: string,
): Promise<boolean> {
  const envHash = env.ADMIN_PASSWORD_HASH?.trim();
  if (envHash) return verifyPassword(password, envHash);
  if (env.ADMIN_PASSWORD) return verifyPlainPassword(password, env.ADMIN_PASSWORD);
  const stored = await storedPasswordHash(store);
  if (stored) return verifyPassword(password, stored);
  return false;
}

export async function saveSetupPassword(store: Store, password: string): Promise<void> {
  await store.setSetting(PASSWORD_HASH_KEY, await hashPassword(password));
}

export async function createSessionCookie(
  env: Env,
  email: string,
  request: Request,
): Promise<{ cookie: string; session: Session } | null> {
  const secret = sessionSecret(env);
  if (!secret) return null;
  const session: Session = {
    email,
    csrf: randomId(),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payload = toBase64Url(JSON.stringify(session));
  const signature = await hmacSign(secret, payload);
  const token = `${payload}.${signature}`;
  return { cookie: serializeCookie(token, request, SESSION_TTL_SECONDS), session };
}

export async function readSession(env: Env, request: Request): Promise<Session | null> {
  const secret = sessionSecret(env);
  if (!secret) return null;
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!(await hmacVerify(secret, payload, signature))) return null;
  try {
    const session = JSON.parse(fromBase64Url(payload)) as Session;
    if (!session.email || !session.csrf || !session.exp) return null;
    if (session.exp * 1000 < Date.now()) return null;
    if (session.email !== adminEmail(env)) return null;
    return session;
  } catch {
    return null;
  }
}

export function clearSessionCookie(request: Request): string {
  return serializeCookie("", request, 0);
}

export function assertCsrf(session: Session, form: URLSearchParams, request: Request): boolean {
  const token = form.get("csrf") ?? request.headers.get("x-csrf-token");
  if (!token || token !== session.csrf) return false;
  const origin = request.headers.get("Origin");
  // Browsers send Origin: null on form POST when Referrer-Policy is no-referrer.
  // The session CSRF token remains the authenticity check in that case.
  if (origin && origin !== "null") {
    const expected = new URL(request.url).origin;
    if (origin !== expected) return false;
  }
  return true;
}

function serializeCookie(value: string, request: Request, maxAge: number): string {
  const secure = new URL(request.url).protocol === "https:";
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function toBase64Url(value: string): string {
  return btoa(value).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string): string {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4);
  return atob(padded);
}
