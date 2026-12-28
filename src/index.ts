import {
  adminEmail,
  assertCsrf,
  clearSessionCookie,
  createSessionCookie,
  describeAuth,
  passwordIsConfigured,
  readSession,
  saveSetupPassword,
  verifyAdminPassword,
} from "./auth";
import { htmlResponse, json, redirect } from "./html";
import { adminPage, loginPage, publicPage } from "./pages";
import { getStore, parseItemInput } from "./store";
import type { Session } from "./types";

const ADMIN_VIEWS = new Set(["overview", "items", "share", "release"]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await route(request, env);
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "request failed",
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return json({ error: "Internal error" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const store = getStore(env);

  if (url.pathname === "/health") {
    return json({ ok: true, store: store.kind });
  }

  if (url.pathname === "/favicon.svg") {
    return new Response(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#9a3412"/><text x="16" y="22" text-anchor="middle" font-size="16" fill="#fffaf3" font-family="Georgia, serif">J</text></svg>`,
      {
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      },
    );
  }

  if (url.pathname === "/" && request.method === "GET") {
    const items = await store.listItems();
    return htmlResponse(publicPage(items));
  }

  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
    return handleAdmin(request, env, url, store);
  }

  return htmlResponse("<!doctype html><title>Not found</title><p>Not found.</p>", { status: 404 });
}

async function handleAdmin(
  request: Request,
  env: Env,
  url: URL,
  store: ReturnType<typeof getStore>,
): Promise<Response> {
  const session = await readSession(env, request);

  if (url.pathname === "/admin/login" && request.method === "POST") {
    return login(request, env, store);
  }
  if (url.pathname === "/admin/setup" && request.method === "POST") {
    return setup(request, env, store);
  }
  if (url.pathname === "/admin/logout" && request.method === "POST") {
    if (!session) return redirect("/admin");
    const form = await readForm(request);
    if (!assertCsrf(session, form, request)) return htmlResponse("Invalid CSRF token.", { status: 403, admin: true });
    return redirect("/admin", { "Set-Cookie": clearSessionCookie(request) });
  }

  if (!session) {
    if (url.pathname !== "/admin" || request.method !== "GET") {
      return json({ error: "Authentication required" }, 401);
    }
    const auth = await describeAuth(env, store, request);
    return htmlResponse(loginPage({ auth }), { admin: true });
  }

  if (url.pathname === "/admin" && request.method === "GET") {
    return renderAdmin(url, store, session);
  }

  if (url.pathname === "/admin/items" && request.method === "POST") {
    return mutate(request, session, async (form) => {
      const input = parseItemInput(form);
      if ("error" in input) return redirect("/admin?view=items&error=" + encodeURIComponent(input.error));
      await store.createItem(input);
      return redirect("/admin?view=items&ok=" + encodeURIComponent("Item added."));
    });
  }

  const itemMatch = url.pathname.match(/^\/admin\/items\/([^/]+)(?:\/(delete|move))?$/);
  if (itemMatch && request.method === "POST") {
    const id = decodeURIComponent(itemMatch[1]!);
    const action = itemMatch[2];
    return mutate(request, session, async (form) => {
      if (action === "delete") {
        await store.deleteItem(id);
        return redirect("/admin?view=items&ok=" + encodeURIComponent("Item deleted."));
      }
      if (action === "move") {
        const direction = form.get("direction") === "up" ? "up" : "down";
        await store.moveItem(id, direction);
        return redirect("/admin?view=items");
      }
      const input = parseItemInput(form);
      if ("error" in input) {
        return redirect("/admin?view=items&edit=" + encodeURIComponent(id) + "&error=" + encodeURIComponent(input.error));
      }
      const updated = await store.updateItem(id, input);
      if (!updated) return redirect("/admin?view=items&error=" + encodeURIComponent("Item not found."));
      return redirect("/admin?view=items&ok=" + encodeURIComponent("Item saved."));
    });
  }

  const checkMatch = url.pathname.match(/^\/admin\/checks\/(\d+)$/);
  if (checkMatch && request.method === "POST") {
    return mutate(request, session, async (form) => {
      const id = Number(checkMatch[1]);
      const done = form.get("done") === "1";
      await store.setCheck(id, done);
      return redirect("/admin?view=release");
    });
  }

  return json({ error: "Not found" }, 404);
}

async function renderAdmin(
  url: URL,
  store: ReturnType<typeof getStore>,
  session: Session,
): Promise<Response> {
  const viewParam = url.searchParams.get("view") ?? "overview";
  const view = ADMIN_VIEWS.has(viewParam) ? (viewParam as "overview" | "items" | "share" | "release") : "overview";
  const items = await store.listItems();
  const checks = await store.listChecks();
  const editId = url.searchParams.get("edit");
  const edit = editId ? items.find((item) => item.id === editId) ?? null : null;
  return htmlResponse(
    adminPage({
      view,
      session,
      items,
      checks,
      storeKind: store.kind,
      query: url.searchParams.get("q") ?? "",
      visibility: url.searchParams.get("visibility") ?? "all",
      kind: url.searchParams.get("kind") ?? "all",
      flash: url.searchParams.get("ok") ?? undefined,
      error: url.searchParams.get("error") ?? undefined,
      edit,
    }),
    { admin: true },
  );
}

async function login(request: Request, env: Env, store: ReturnType<typeof getStore>): Promise<Response> {
  const auth = await describeAuth(env, store, request);
  const form = await readForm(request);
  const email = (form.get("email") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  if (!(await passwordIsConfigured(env, store))) {
    return htmlResponse(loginPage({ auth, error: "Admin password is not configured yet." }), {
      status: 400,
      admin: true,
    });
  }
  const emailOk = email === adminEmail(env);
  const passwordOk = await verifyAdminPassword(env, store, password);
  if (!emailOk || !passwordOk) {
    return htmlResponse(loginPage({ auth, error: "Email or password is incorrect." }), {
      status: 401,
      admin: true,
    });
  }
  const created = await createSessionCookie(env, email, request);
  if (!created) {
    return htmlResponse(loginPage({ auth, error: "SESSION_SECRET is not configured." }), {
      status: 500,
      admin: true,
    });
  }
  console.log(JSON.stringify({ message: "admin login", email }));
  return redirect("/admin", { "Set-Cookie": created.cookie });
}

async function setup(request: Request, env: Env, store: ReturnType<typeof getStore>): Promise<Response> {
  const auth = await describeAuth(env, store, request);
  if (auth.passwordConfigured || !auth.canSetup) {
    return htmlResponse(loginPage({ auth, error: auth.setupBlockedReason || "Setup is not available." }), {
      status: 403,
      admin: true,
    });
  }
  const form = await readForm(request);
  if (auth.setupTokenRequired) {
    const token = form.get("setup_token") ?? "";
    if (token !== (env.SETUP_TOKEN ?? "")) {
      return htmlResponse(loginPage({ auth, error: "Setup token is incorrect." }), { status: 403, admin: true });
    }
  }
  const password = form.get("password") ?? "";
  const confirm = form.get("confirm") ?? "";
  if (password.length < 10) {
    return htmlResponse(loginPage({ auth, error: "Use a password with at least 10 characters." }), {
      status: 400,
      admin: true,
    });
  }
  if (password !== confirm) {
    return htmlResponse(loginPage({ auth, error: "Passwords do not match." }), { status: 400, admin: true });
  }
  await saveSetupPassword(store, password);
  const created = await createSessionCookie(env, adminEmail(env), request);
  if (!created) {
    return htmlResponse(loginPage({ auth, error: "SESSION_SECRET is not configured." }), {
      status: 500,
      admin: true,
    });
  }
  return redirect("/admin", { "Set-Cookie": created.cookie });
}

async function mutate(
  request: Request,
  session: Session,
  run: (form: URLSearchParams) => Promise<Response>,
): Promise<Response> {
  const form = await readForm(request);
  if (!assertCsrf(session, form, request)) {
    return json({ error: "Invalid CSRF token" }, 403);
  }
  return run(form);
}

async function readForm(request: Request): Promise<URLSearchParams> {
  const contentType = request.headers.get("Content-Type") ?? "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    return new URLSearchParams(await request.text());
  }
  if (contentType.includes("multipart/form-data")) {
    const data = await request.formData();
    const params = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (typeof value === "string") params.set(key, value);
    }
    return params;
  }
  return new URLSearchParams(await request.text());
}
