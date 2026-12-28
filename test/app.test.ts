import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { LITTLE_LIFTS, LITTLE_LIFTS_LINKS } from "../src/little-lifts";

const ADMIN_EMAIL = "jamesguy41956@gmail.com";
const ADMIN_PASSWORD = "correct-horse-battery";
const SESSION_SECRET = "test-session-secret-value-not-for-production";

function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    SESSION_SECRET,
    ...overrides,
  } as Env;
}

async function fetchApp(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  return worker.fetch(new Request(`https://james.finux.tech${path}`, init), env);
}

function cookieFrom(response: Response): string {
  const header = response.headers.get("Set-Cookie") ?? "";
  return header.split(";")[0] ?? "";
}

async function login(env: Env): Promise<{ cookie: string; csrf: string; html: string }> {
  const response = await fetchApp(env, "/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  expect(response.status).toBe(303);
  const cookie = cookieFrom(response);
  const admin = await fetchApp(env, "/admin", { headers: { Cookie: cookie } });
  const html = await admin.text();
  const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1];
  if (!csrf) throw new Error("csrf token missing from admin page");
  return { cookie, csrf, html };
}

function assertSafeExternalLinks(html: string): void {
  for (const link of LITTLE_LIFTS_LINKS) {
    expect(html).toContain(`href="${link.href}"`);
  }
  const anchors = [...html.matchAll(/<a\b[^>]*>/g)].map((match) => match[0]);
  const campaign = anchors.filter((tag) => tag.includes("little-lifts-bellevue.givingbanjo16.chatgpt.site"));
  expect(campaign.length).toBeGreaterThanOrEqual(4);
  for (const tag of campaign) {
    expect(tag).toContain('target="_blank"');
    expect(tag).toContain('rel="noopener noreferrer"');
    expect(tag).toContain('referrerpolicy="no-referrer"');
    expect(tag).not.toMatch(/session|token|csrf|password|admin_email/i);
  }
}

describe("public hub", () => {
  it("serves the Little Lifts card, donation sites, disclosure, and Freeway", async () => {
    const env = testEnv();
    const response = await fetchApp(env, "/");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(LITTLE_LIFTS.title);
    expect(html).toContain("Pass It On Clothing Closet");
    expect(html).toContain("Bellevue Fish &amp; Loaves");
    expect(html).toContain("Independent invitation to donate directly");
    expect(html).toContain("https://freeway.planandstack.finux.tech");
    expect(html).toContain("Open drive");
    expect(html).toContain("Donation details");
    expect(html).toContain("Watch video");
    expect(html).toContain("Print flyer");
    assertSafeExternalLinks(html);
    expect(html).not.toContain(SESSION_SECRET);
    expect(html).not.toContain(ADMIN_PASSWORD);
  });
});

describe("admin auth", () => {
  it("shows sign-in when a password is configured and blocks admin HTML", async () => {
    const env = testEnv();
    const response = await fetchApp(env, "/admin");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Sign in");
    expect(html).not.toContain("Hosted items and links");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("shows a setup notice when no password is set on a public host", async () => {
    const env = testEnv({ ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_HASH: undefined });
    const html = await (await fetchApp(env, "/admin")).text();
    expect(html).toContain("No admin password is set");
    expect(html).toContain("ADMIN_PASSWORD_HASH");
  });

  it("rejects unauthenticated admin mutations", async () => {
    const env = testEnv();
    const create = await fetchApp(env, "/admin/items", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        title: "Nope",
        url: "https://example.com",
        kind: "link",
        visibility: "public",
        csrf: "x",
      }),
    });
    expect(create.status).toBe(401);

    const check = await fetchApp(env, "/admin/checks/0", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "done=1&csrf=x",
    });
    expect(check.status).toBe(401);
  });

  it("rejects a wrong password and accepts the admin account", async () => {
    const env = testEnv();
    const denied = await fetchApp(env, "/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ email: ADMIN_EMAIL, password: "wrong-password" }),
    });
    expect(denied.status).toBe(401);

    const { html, cookie } = await login(env);
    expect(cookie.startsWith("james_session=")).toBe(true);
    expect(html).toContain("Little Lifts");
    expect(html).toContain("Host status");
    assertSafeExternalLinks(html);
  });
});

describe("hosted items CRUD", () => {
  it("creates, updates, hides, reorders, and deletes items", async () => {
    const env = testEnv();
    const { cookie, csrf } = await login(env);

    const created = await fetchApp(env, "/admin/items", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
      },
      body: new URLSearchParams({
        csrf,
        title: "Night drop",
        url: "https://example.com/drop",
        body: "A public note",
        kind: "project",
        visibility: "public",
      }),
    });
    expect(created.status).toBe(303);

    let publicHtml = await (await fetchApp(env, "/")).text();
    expect(publicHtml).toContain("Night drop");
    expect(publicHtml).toContain("https://example.com/drop");

    const itemsPage = await (await fetchApp(env, "/admin?view=items", { headers: { Cookie: cookie } })).text();
    const nightRow = itemsPage.split("<tr>").find((row) => row.includes("Night drop"));
    const id = nightRow?.match(/\/admin\/items\/([^"/]+)\/delete/)?.[1];
    expect(id).toBeTruthy();

    const hidden = await fetchApp(env, `/admin/items/${id}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
      },
      body: new URLSearchParams({
        csrf,
        title: "Night drop",
        url: "https://example.com/drop",
        body: "Now private",
        kind: "project",
        visibility: "admin",
      }),
    });
    expect(hidden.status).toBe(303);

    publicHtml = await (await fetchApp(env, "/")).text();
    expect(publicHtml).not.toContain("Night drop");
    expect(publicHtml).not.toContain("Now private");

    const moved = await fetchApp(env, `/admin/items/${id}/move`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
      },
      body: new URLSearchParams({ csrf, direction: "up" }),
    });
    expect(moved.status).toBe(303);

    const deleted = await fetchApp(env, `/admin/items/${id}/delete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
      },
      body: new URLSearchParams({ csrf }),
    });
    expect(deleted.status).toBe(303);

    const after = await (await fetchApp(env, "/admin?view=items", { headers: { Cookie: cookie } })).text();
    expect(after).not.toContain("Night drop");
  });

  it("accepts item writes when the browser sends Origin: null", async () => {
    const env = testEnv();
    const { cookie, csrf } = await login(env);
    const response = await fetchApp(env, "/admin/items", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
        Origin: "null",
      },
      body: new URLSearchParams({
        csrf,
        title: "Null origin drop",
        url: "https://example.com/null-origin",
        kind: "link",
        visibility: "admin",
      }),
    });
    expect(response.status).toBe(303);
  });

  it("rejects item writes with a bad CSRF token", async () => {
    const env = testEnv();
    const { cookie } = await login(env);
    const response = await fetchApp(env, "/admin/items", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
        Origin: "https://evil.example",
      },
      body: new URLSearchParams({
        csrf: "forged",
        title: "Nope",
        url: "https://example.com",
        kind: "link",
        visibility: "public",
      }),
    });
    expect(response.status).toBe(403);
  });
});

describe("admin Little Lifts views", () => {
  it("renders share templates, checklist, and isolation notes after sign-in", async () => {
    const env = testEnv();
    const { cookie, csrf } = await login(env);

    const share = await (await fetchApp(env, "/admin?view=share", { headers: { Cookie: cookie } })).text();
    expect(share).toContain(LITTLE_LIFTS.announcement.replaceAll("&", "&amp;"));
    expect(share).toContain("Pass It On Clothing Closet");
    expect(share).toContain("419-484-2814");

    const release = await (await fetchApp(env, "/admin?view=release", { headers: { Cookie: cookie } })).text();
    expect(release).toContain("Confirm James");
    expect(release).toContain("noopener noreferrer");
    expect(release).toContain("Embeddable Little Lifts card");

    const marked = await fetchApp(env, "/admin/checks/0", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookie,
      },
      body: new URLSearchParams({ csrf, done: "1" }),
    });
    expect(marked.status).toBe(303);
    const after = await (await fetchApp(env, "/admin?view=release", { headers: { Cookie: cookie } })).text();
    expect(after).toContain("Recorded done");
  });
});
