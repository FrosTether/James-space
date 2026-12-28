import { escapeHtml } from "./html";
import {
  ADMIN_CARD_SNIPPET,
  DONATION_SITES,
  EXTERNAL_LINK_ATTRS,
  FREEWAY_URL,
  LITTLE_LIFTS,
  LITTLE_LIFTS_LINKS,
  SHARE_TEMPLATES,
  littleLiftsAnchor,
} from "./little-lifts";
import { STYLES } from "./styles";
import type { AuthConfig } from "./auth";
import type { HostedItem, ReleaseCheck, Session, StoreKind } from "./types";

type LayoutOpts = {
  title: string;
  admin?: boolean;
  body: string;
};

export function layout({ title, admin, body }: LayoutOpts): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="same-origin">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <title>${escapeHtml(title)}</title>
  <style>${STYLES}</style>
</head>
<body>
  <div class="wrap">
    ${body}
    <p class="footer">${admin ? "Authenticated admin for james.finux.tech. Session cookies stay on this host." : "james.finux.tech · public hub"}</p>
  </div>
  <script>
    document.querySelectorAll("[data-copy]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.getAttribute("data-copy");
        const source = id ? document.getElementById(id) : null;
        if (!source) return;
        await navigator.clipboard.writeText(source.textContent || "");
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = "Copy"; }, 1200);
      });
    });
  </script>
</body>
</html>`;
}

function liftsCard(headingTag: "h2" | "h3" = "h2"): string {
  const links = LITTLE_LIFTS_LINKS.map((link) => littleLiftsAnchor(link.href, link.label)).join("");
  return `<section class="card" aria-labelledby="little-lifts-title">
    <p class="kicker">Featured campaign</p>
    <${headingTag} id="little-lifts-title">${escapeHtml(LITTLE_LIFTS.title)}</${headingTag}>
    <p>${escapeHtml(LITTLE_LIFTS.summary)}</p>
    <div class="actions">${links}</div>
    <div class="grid two">
      <div>
        <h3>Clothes</h3>
        <p><a href="${DONATION_SITES.clothes.website}" ${EXTERNAL_LINK_ATTRS}>${escapeHtml(DONATION_SITES.clothes.organization)}</a><br>
        ${escapeHtml(DONATION_SITES.clothes.address)}<br>
        ${escapeHtml(DONATION_SITES.clothes.accepts)}. ${escapeHtml(DONATION_SITES.clothes.schedule)}.</p>
      </div>
      <div>
        <h3>Food and personal care</h3>
        <p><a href="${DONATION_SITES.food.listing}" ${EXTERNAL_LINK_ATTRS}>${escapeHtml(DONATION_SITES.food.organization)}</a><br>
        ${escapeHtml(DONATION_SITES.food.address)}<br>
        Call <a href="${DONATION_SITES.food.phoneHref}">${escapeHtml(DONATION_SITES.food.phone)}</a> before shopping to confirm current needs and delivery times.</p>
      </div>
    </div>
    <p class="disclosure">${escapeHtml(LITTLE_LIFTS.disclosure)}</p>
  </section>`;
}

function hostedItemHtml(item: HostedItem, admin: boolean): string {
  const href = item.url
    ? `<a href="${escapeHtml(item.url)}" ${EXTERNAL_LINK_ATTRS}>${escapeHtml(item.title)}</a>`
    : `<strong>${escapeHtml(item.title)}</strong>`;
  return `<article class="item">
    <div>
      <div>${href}</div>
      ${item.body ? `<p class="muted">${escapeHtml(item.body)}</p>` : ""}
      <div class="meta">${escapeHtml(item.kind)}${admin ? ` · <span class="badge ${item.visibility}">${item.visibility === "public" ? "Public" : "Admin-only"}</span>` : ""}</div>
    </div>
  </article>`;
}

export function publicPage(items: HostedItem[]): string {
  const publicItems = items.filter((item) => item.visibility === "public");
  const extra = publicItems.filter((item) => item.url !== FREEWAY_URL);
  const list =
    extra.length === 0
      ? `<p class="muted">James has not published extra drops yet. Check back here for links, notes, and projects.</p>`
      : `<div class="item-list">${extra.map((item) => hostedItemHtml(item, false)).join("")}</div>`;

  return layout({
    title: "James · james.finux.tech",
    body: `
      <header class="top">
        <div class="brand">
          <strong>James</strong>
          <span>Public hub for links, drops, and projects</span>
        </div>
        <nav class="nav">
          <a href="${FREEWAY_URL}" ${EXTERNAL_LINK_ATTRS}>Freeway</a>
          <a href="/admin">Admin</a>
        </nav>
      </header>
      <section class="hero">
        <p class="kicker">james.finux.tech</p>
        <h1>Hosted here.</h1>
        <p>Public links and projects from James, plus the Little Lifts invitation for Bellevue neighbors.</p>
      </section>
      ${liftsCard("h2")}
      <section class="panel" style="margin-top:16px">
        <h2>Drops and projects</h2>
        ${list}
        <div class="item">
          <div>
            <a href="${FREEWAY_URL}" ${EXTERNAL_LINK_ATTRS}>Freeway</a>
            <p class="muted">Plan and Stack freeway panel.</p>
          </div>
        </div>
      </section>
    `,
  });
}

export function loginPage(opts: {
  auth: AuthConfig;
  error?: string;
  notice?: string;
}): string {
  const { auth, error, notice } = opts;
  let form = "";
  if (!auth.passwordConfigured && auth.canSetup) {
    form = `<form class="stack" method="post" action="/admin/setup">
      <p>Create the admin password for <strong>${escapeHtml(auth.email)}</strong>. It is stored as a PBKDF2 hash.</p>
      ${auth.setupTokenRequired ? `<label>Setup token<input type="password" name="setup_token" required autocomplete="off"></label>` : ""}
      <label>New password<input type="password" name="password" required minlength="10" autocomplete="new-password"></label>
      <label>Confirm password<input type="password" name="confirm" required minlength="10" autocomplete="new-password"></label>
      <button class="primary" type="submit">Save password and continue</button>
    </form>`;
  } else if (!auth.passwordConfigured) {
    form = `<div class="flash">${escapeHtml(auth.setupBlockedReason || "Admin password is not configured.")}</div>
      <p>On the machine that can deploy this Worker:</p>
      <pre>npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_PASSWORD_HASH</pre>
      <p class="muted">Generate a hash with <code>npm run hash-password -- 'your-password'</code>. ADMIN_EMAIL defaults to ${escapeHtml(auth.email)}.</p>`;
  } else if (!auth.sessionSecret) {
    form = `<div class="flash">SESSION_SECRET is missing, so sign-in cannot issue a session cookie. Set it with <code>npx wrangler secret put SESSION_SECRET</code>.</div>`;
  } else {
    form = `<form class="stack" method="post" action="/admin/login">
      <label>Email<input type="email" name="email" value="${escapeHtml(auth.email)}" required autocomplete="username"></label>
      <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
      <button class="primary" type="submit">Sign in</button>
    </form>`;
  }

  return layout({
    title: "Admin sign-in · james.finux.tech",
    admin: true,
    body: `
      <header class="top">
        <div class="brand"><strong>James admin</strong><span>Sign in to manage hosted items</span></div>
        <nav class="nav"><a href="/">Public hub</a></nav>
      </header>
      <section class="panel">
        <h1>Admin</h1>
        ${notice ? `<div class="flash ok">${escapeHtml(notice)}</div>` : ""}
        ${error ? `<div class="flash error">${escapeHtml(error)}</div>` : ""}
        ${form}
      </section>
    `,
  });
}

type AdminView = "overview" | "items" | "share" | "release";

export function adminPage(opts: {
  view: AdminView;
  session: Session;
  items: HostedItem[];
  checks: ReleaseCheck[];
  storeKind: StoreKind;
  query: string;
  visibility: string;
  kind: string;
  flash?: string;
  error?: string;
  edit?: HostedItem | null;
}): string {
  const { view, session, items, checks, storeKind } = opts;
  const publicCount = items.filter((item) => item.visibility === "public").length;
  const doneCount = checks.filter((check) => check.done).length;
  const tabs: Array<[AdminView, string]> = [
    ["overview", "Overview"],
    ["items", "Hosted items"],
    ["share", "Share & locations"],
    ["release", "Release & access"],
  ];

  let content = "";
  if (view === "overview") content = overviewView(items, checks, storeKind, publicCount, doneCount);
  if (view === "items") content = itemsView(opts);
  if (view === "share") content = shareView();
  if (view === "release") content = releaseView(checks, session.csrf);

  return layout({
    title: "Admin · james.finux.tech",
    admin: true,
    body: `
      <header class="top">
        <div class="brand">
          <strong>James admin</strong>
          <span>${escapeHtml(session.email)}</span>
        </div>
        <nav class="nav">
          <a href="/">Public hub</a>
          <form method="post" action="/admin/logout">
            <input type="hidden" name="csrf" value="${escapeHtml(session.csrf)}">
            <button type="submit">Sign out</button>
          </form>
        </nav>
      </header>
      <nav class="tabs">
        ${tabs
          .map(
            ([id, label]) =>
              `<a href="/admin?view=${id}" ${view === id ? 'aria-current="page"' : ""}>${label}</a>`,
          )
          .join("")}
      </nav>
      ${opts.flash ? `<div class="flash ok">${escapeHtml(opts.flash)}</div>` : ""}
      ${opts.error ? `<div class="flash error">${escapeHtml(opts.error)}</div>` : ""}
      ${content}
    `,
  });
}

function overviewView(
  items: HostedItem[],
  checks: ReleaseCheck[],
  storeKind: StoreKind,
  publicCount: number,
  doneCount: number,
): string {
  return `
    ${liftsCard("h2")}
    <section class="panel" style="margin-top:16px">
      <h2>Host status</h2>
      <div class="metrics">
        <div class="metric"><strong>james.finux.tech</strong><span class="muted">Worker target host</span></div>
        <div class="metric"><strong>${items.length}</strong><span class="muted">Hosted items</span></div>
        <div class="metric"><strong>${publicCount}</strong><span class="muted">Public items</span></div>
        <div class="metric"><strong>${doneCount} of ${checks.length}</strong><span class="muted">Release checks done</span></div>
      </div>
      <p class="muted">Storage backend: ${escapeHtml(storeKind)}. Little Lifts links open in a new tab and do not receive this session.</p>
    </section>
  `;
}

function itemsView(opts: {
  session: Session;
  items: HostedItem[];
  query: string;
  visibility: string;
  kind: string;
  edit?: HostedItem | null;
}): string {
  const q = opts.query.trim().toLowerCase();
  const filtered = opts.items.filter((item) => {
    if (opts.visibility !== "all" && item.visibility !== opts.visibility) return false;
    if (opts.kind !== "all" && item.kind !== opts.kind) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      (item.url ?? "").toLowerCase().includes(q) ||
      (item.body ?? "").toLowerCase().includes(q)
    );
  });
  const editing = opts.edit;
  const formAction = editing ? `/admin/items/${encodeURIComponent(editing.id)}` : "/admin/items";

  const rows = filtered
    .map((item) => {
      return `<tr>
        <td>${escapeHtml(item.title)}<div class="meta">${item.url ? escapeHtml(item.url) : "No URL"}</div></td>
        <td>${escapeHtml(item.kind)}</td>
        <td><span class="badge ${item.visibility}">${item.visibility === "public" ? "Public" : "Admin-only"}</span></td>
        <td class="row-actions">
          <form method="post" action="/admin/items/${encodeURIComponent(item.id)}/move">
            <input type="hidden" name="csrf" value="${escapeHtml(opts.session.csrf)}">
            <input type="hidden" name="direction" value="up">
            <button type="submit">Up</button>
          </form>
          <form method="post" action="/admin/items/${encodeURIComponent(item.id)}/move">
            <input type="hidden" name="csrf" value="${escapeHtml(opts.session.csrf)}">
            <input type="hidden" name="direction" value="down">
            <button type="submit">Down</button>
          </form>
          <a class="btn" href="/admin?view=items&edit=${encodeURIComponent(item.id)}">Edit</a>
          <form method="post" action="/admin/items/${encodeURIComponent(item.id)}/delete">
            <input type="hidden" name="csrf" value="${escapeHtml(opts.session.csrf)}">
            <button type="submit">Delete</button>
          </form>
        </td>
      </tr>`;
    })
    .join("");

  return `
    <section class="panel">
      <h2>Hosted items and links</h2>
      <form class="grid two" method="get" action="/admin">
        <input type="hidden" name="view" value="items">
        <label>Search<input name="q" value="${escapeHtml(opts.query)}" placeholder="Name or address"></label>
        <label>Visibility
          <select name="visibility">
            ${["all", "public", "admin"].map((value) => `<option value="${value}" ${opts.visibility === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
        <label>Kind
          <select name="kind">
            ${["all", "link", "note", "project"].map((value) => `<option value="${value}" ${opts.kind === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
        <div class="actions"><button type="submit">Filter</button><a class="btn" href="/admin?view=items">Show all</a></div>
      </form>
      <p class="muted">Showing ${filtered.length} of ${opts.items.length} items.</p>
      <table>
        <thead><tr><th>Item</th><th>Kind</th><th>Visibility</th><th>Actions</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4">No items match these filters.</td></tr>`}</tbody>
      </table>
    </section>
    <section class="panel" style="margin-top:16px">
      <h2>${editing ? "Edit item" : "Add item"}</h2>
      <form class="stack" method="post" action="${formAction}">
        <input type="hidden" name="csrf" value="${escapeHtml(opts.session.csrf)}">
        <label>Title<input name="title" required maxlength="160" value="${escapeHtml(editing?.title ?? "")}"></label>
        <label>URL<input name="url" type="url" value="${escapeHtml(editing?.url ?? "")}" placeholder="https://"></label>
        <label>Note<textarea name="body">${escapeHtml(editing?.body ?? "")}</textarea></label>
        <label>Kind
          <select name="kind">
            ${(["link", "note", "project"] as const)
              .map((value) => `<option value="${value}" ${(editing?.kind ?? "link") === value ? "selected" : ""}>${value}</option>`)
              .join("")}
          </select>
        </label>
        <label>Visibility
          <select name="visibility">
            <option value="public" ${(editing?.visibility ?? "public") === "public" ? "selected" : ""}>Public</option>
            <option value="admin" ${editing?.visibility === "admin" ? "selected" : ""}>Admin-only</option>
          </select>
        </label>
        <div class="actions">
          <button class="primary" type="submit">${editing ? "Save changes" : "Add item"}</button>
          ${editing ? `<a class="btn" href="/admin?view=items">Cancel</a>` : ""}
        </div>
      </form>
    </section>
  `;
}

function shareView(): string {
  const templates = (Object.keys(SHARE_TEMPLATES) as Array<keyof typeof SHARE_TEMPLATES>)
    .map((key) => {
      const template = SHARE_TEMPLATES[key];
      return `<article class="card">
        <h3>${escapeHtml(template.label)}</h3>
        <p class="muted">${escapeHtml(template.note)}</p>
        <pre id="share-${key}">${escapeHtml(template.text)}</pre>
        <button type="button" data-copy="share-${key}">Copy</button>
      </article>`;
    })
    .join("");

  return `
    <section class="panel">
      <h2>Ready-to-share announcement</h2>
      <p>Only the neighbor post is the handoff's exact wording. The window note and short text are shortened previews.</p>
      <div class="grid">${templates}</div>
    </section>
    <section class="panel" style="margin-top:16px">
      <h2>Bellevue donation sites</h2>
      <div class="grid two">
        <div>
          <h3>${escapeHtml(DONATION_SITES.clothes.organization)}</h3>
          <p>${escapeHtml(DONATION_SITES.clothes.address)}<br>
          ${escapeHtml(DONATION_SITES.clothes.accepts)}<br>
          ${escapeHtml(DONATION_SITES.clothes.schedule)}<br>
          <a href="${DONATION_SITES.clothes.website}" ${EXTERNAL_LINK_ATTRS}>${DONATION_SITES.clothes.website}</a></p>
        </div>
        <div>
          <h3>${escapeHtml(DONATION_SITES.food.organization)}</h3>
          <p>${escapeHtml(DONATION_SITES.food.address)}<br>
          <a href="${DONATION_SITES.food.phoneHref}">${escapeHtml(DONATION_SITES.food.phone)}</a><br>
          ${escapeHtml(DONATION_SITES.food.before)}<br>
          <a href="${DONATION_SITES.food.listing}" ${EXTERNAL_LINK_ATTRS}>Pantry listing</a></p>
        </div>
      </div>
      <p class="disclosure">${escapeHtml(LITTLE_LIFTS.disclosureLong)}</p>
    </section>
  `;
}

function releaseView(checks: ReleaseCheck[], csrf: string): string {
  const rows = checks
    .map(
      (check) => `<form class="check" method="post" action="/admin/checks/${check.id}">
        <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
        <input type="hidden" name="done" value="${check.done ? "0" : "1"}">
        <button type="submit">${check.done ? "Done" : "Mark done"}</button>
        <div>
          <div>${escapeHtml(check.text)}</div>
          <div class="meta">${check.done ? "Recorded done" : "Not yet recorded"}${check.updatedAt ? ` · ${escapeHtml(check.updatedAt)}` : ""}</div>
        </div>
      </form>`,
    )
    .join("");

  return `
    <section class="panel">
      <h2>Release checklist</h2>
      <div class="checks">${rows}</div>
    </section>
    <section class="panel" style="margin-top:16px">
      <h2>Security and role isolation</h2>
      <ul>
        <li>james.finux.tech keeps its own authenticated admin checks around this panel.</li>
        <li>A public Little Lifts link never grants access to <code>/admin</code>.</li>
        <li>Campaign links use <code>target="_blank"</code>, <code>rel="noopener noreferrer"</code>, and <code>referrerpolicy="no-referrer"</code>.</li>
        <li>Session values, account identifiers, and admin credentials are never appended to campaign URLs.</li>
        <li>Access for the configured admin email comes only from this panel's sign-in, not from the campaign.</li>
      </ul>
    </section>
    <section class="panel" style="margin-top:16px">
      <h2>Embeddable Little Lifts card</h2>
      <p>Plain public links only. Place this inside an authenticated admin template after the existing authorization check.</p>
      <pre id="embed-snippet">${escapeHtml(ADMIN_CARD_SNIPPET)}</pre>
      <button type="button" data-copy="embed-snippet">Copy</button>
    </section>
  `;
}
