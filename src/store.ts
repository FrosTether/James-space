import { RELEASE_CHECKS, FREEWAY_ADMIN_URL, FREEWAY_URL, PLAN_AND_STACK_ADMIN_URL } from "./little-lifts";
import { randomId } from "./crypto";
import type {
  HostedItem,
  ItemInput,
  ItemKind,
  ItemVisibility,
  ReleaseCheck,
  StoreKind,
} from "./types";

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    url TEXT,
    body TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('link', 'note', 'project')),
    visibility TEXT NOT NULL CHECK (visibility IN ('public', 'admin')),
    sort_order INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_items_visibility_sort ON items (visibility, sort_order)`,
  `CREATE TABLE IF NOT EXISTS release_checks (
    id INTEGER PRIMARY KEY,
    done INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

type MemoryState = {
  items: HostedItem[];
  checks: Map<number, { done: boolean; updatedAt: string | null }>;
  settings: Map<string, string>;
  seeded: boolean;
};

const memoryByEnv = new WeakMap<object, MemoryState>();

export type Store = {
  kind: StoreKind;
  listItems(): Promise<HostedItem[]>;
  getItem(id: string): Promise<HostedItem | null>;
  createItem(input: ItemInput): Promise<HostedItem>;
  updateItem(id: string, input: ItemInput): Promise<HostedItem | null>;
  deleteItem(id: string): Promise<boolean>;
  moveItem(id: string, direction: "up" | "down"): Promise<void>;
  listChecks(): Promise<ReleaseCheck[]>;
  setCheck(id: number, done: boolean): Promise<ReleaseCheck | null>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
};

export function getStore(env: Env): Store {
  if (env.DB) return d1Store(env.DB);
  if (env.KV) return kvStore(env.KV);
  return memoryStore(env);
}

function nowIso(): string {
  return new Date().toISOString();
}

function seedItems(): HostedItem[] {
  const createdAt = nowIso();
  const seeds: Array<Omit<HostedItem, "id" | "createdAt" | "updatedAt" | "sortOrder">> = [
    {
      title: "Freeway",
      url: FREEWAY_URL,
      body: "Plan and Stack freeway panel.",
      kind: "project",
      visibility: "public",
    },
    {
      title: "Freeway admin",
      url: FREEWAY_ADMIN_URL,
      body: "Separate authenticated admin. James is its admin.",
      kind: "link",
      visibility: "admin",
    },
    {
      title: "Plan and Stack admin",
      url: PLAN_AND_STACK_ADMIN_URL,
      body: "Separate authenticated admin host.",
      kind: "link",
      visibility: "admin",
    },
  ];
  return seeds.map((item, index) => ({
    ...item,
    id: randomId(),
    sortOrder: index,
    createdAt,
    updatedAt: createdAt,
  }));
}

function emptyChecks(): Map<number, { done: boolean; updatedAt: string | null }> {
  const checks = new Map<number, { done: boolean; updatedAt: string | null }>();
  for (let i = 0; i < RELEASE_CHECKS.length; i += 1) {
    checks.set(i, { done: false, updatedAt: null });
  }
  return checks;
}

function sortItems(items: HostedItem[]): HostedItem[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

function checksFromMap(
  map: Map<number, { done: boolean; updatedAt: string | null }>,
): ReleaseCheck[] {
  return RELEASE_CHECKS.map((text, id) => {
    const row = map.get(id);
    return {
      id,
      text,
      done: row?.done ?? false,
      updatedAt: row?.updatedAt ?? null,
    };
  });
}

function memoryStore(env: object): Store {
  let state = memoryByEnv.get(env);
  if (!state) {
    state = {
      items: seedItems(),
      checks: emptyChecks(),
      settings: new Map(),
      seeded: true,
    };
    memoryByEnv.set(env, state);
  }
  const data = state;

  return {
    kind: "memory",
    async listItems() {
      return sortItems(data.items);
    },
    async getItem(id) {
      return data.items.find((item) => item.id === id) ?? null;
    },
    async createItem(input) {
      const createdAt = nowIso();
      const item: HostedItem = {
        id: randomId(),
        ...input,
        sortOrder: data.items.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1,
        createdAt,
        updatedAt: createdAt,
      };
      data.items.push(item);
      return item;
    },
    async updateItem(id, input) {
      const item = data.items.find((row) => row.id === id);
      if (!item) return null;
      item.title = input.title;
      item.url = input.url;
      item.body = input.body;
      item.kind = input.kind;
      item.visibility = input.visibility;
      item.updatedAt = nowIso();
      return { ...item };
    },
    async deleteItem(id) {
      const before = data.items.length;
      data.items = data.items.filter((item) => item.id !== id);
      return data.items.length !== before;
    },
    async moveItem(id, direction) {
      const items = sortItems(data.items);
      const index = items.findIndex((item) => item.id === id);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapWith < 0 || swapWith >= items.length) return;
      const current = items[index]!;
      const other = items[swapWith]!;
      const currentOrder = current.sortOrder;
      current.sortOrder = other.sortOrder;
      other.sortOrder = currentOrder;
      current.updatedAt = nowIso();
      other.updatedAt = current.updatedAt;
    },
    async listChecks() {
      return checksFromMap(data.checks);
    },
    async setCheck(id, done) {
      if (id < 0 || id >= RELEASE_CHECKS.length) return null;
      const updatedAt = nowIso();
      data.checks.set(id, { done, updatedAt });
      return { id, text: RELEASE_CHECKS[id]!, done, updatedAt };
    },
    async getSetting(key) {
      return data.settings.get(key) ?? null;
    },
    async setSetting(key, value) {
      data.settings.set(key, value);
    },
  };
}

type KvBlob = {
  items: HostedItem[];
  checks: Array<{ id: number; done: boolean; updatedAt: string | null }>;
  settings: Record<string, string>;
};

function kvStore(kv: KVNamespace): Store {
  const KEY = "james-space:v1";

  async function load(): Promise<KvBlob> {
    const raw = await kv.get(KEY, "json");
    if (raw && typeof raw === "object") {
      const blob = raw as KvBlob;
      return {
        items: Array.isArray(blob.items) ? blob.items : seedItems(),
        checks: Array.isArray(blob.checks) ? blob.checks : [],
        settings: blob.settings && typeof blob.settings === "object" ? blob.settings : {},
      };
    }
    const blob: KvBlob = {
      items: seedItems(),
      checks: RELEASE_CHECKS.map((_, id) => ({ id, done: false, updatedAt: null })),
      settings: {},
    };
    await kv.put(KEY, JSON.stringify(blob));
    return blob;
  }

  async function save(blob: KvBlob): Promise<void> {
    await kv.put(KEY, JSON.stringify(blob));
  }

  return {
    kind: "kv",
    async listItems() {
      return sortItems((await load()).items);
    },
    async getItem(id) {
      return (await load()).items.find((item) => item.id === id) ?? null;
    },
    async createItem(input) {
      const blob = await load();
      const createdAt = nowIso();
      const item: HostedItem = {
        id: randomId(),
        ...input,
        sortOrder: blob.items.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1,
        createdAt,
        updatedAt: createdAt,
      };
      blob.items.push(item);
      await save(blob);
      return item;
    },
    async updateItem(id, input) {
      const blob = await load();
      const item = blob.items.find((row) => row.id === id);
      if (!item) return null;
      Object.assign(item, input, { updatedAt: nowIso() });
      await save(blob);
      return { ...item };
    },
    async deleteItem(id) {
      const blob = await load();
      const before = blob.items.length;
      blob.items = blob.items.filter((item) => item.id !== id);
      if (blob.items.length === before) return false;
      await save(blob);
      return true;
    },
    async moveItem(id, direction) {
      const blob = await load();
      const items = sortItems(blob.items);
      const index = items.findIndex((item) => item.id === id);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapWith < 0 || swapWith >= items.length) return;
      const current = items[index]!;
      const other = items[swapWith]!;
      const currentOrder = current.sortOrder;
      current.sortOrder = other.sortOrder;
      other.sortOrder = currentOrder;
      blob.items = items;
      await save(blob);
    },
    async listChecks() {
      const blob = await load();
      const map = emptyChecks();
      for (const row of blob.checks) map.set(row.id, { done: row.done, updatedAt: row.updatedAt });
      return checksFromMap(map);
    },
    async setCheck(id, done) {
      if (id < 0 || id >= RELEASE_CHECKS.length) return null;
      const blob = await load();
      const updatedAt = nowIso();
      const existing = blob.checks.find((row) => row.id === id);
      if (existing) {
        existing.done = done;
        existing.updatedAt = updatedAt;
      } else {
        blob.checks.push({ id, done, updatedAt });
      }
      await save(blob);
      return { id, text: RELEASE_CHECKS[id]!, done, updatedAt };
    },
    async getSetting(key) {
      return (await load()).settings[key] ?? null;
    },
    async setSetting(key, value) {
      const blob = await load();
      blob.settings[key] = value;
      await save(blob);
    },
  };
}

function d1Store(db: D1Database): Store {
  let ready: Promise<void> | null = null;

  async function ensure(): Promise<void> {
    if (!ready) {
      ready = (async () => {
        for (const statement of SCHEMA_STATEMENTS) {
          await db.prepare(statement).run();
        }
        const count = await db.prepare("SELECT COUNT(*) AS n FROM items").first<{ n: number }>();
        if ((count?.n ?? 0) === 0) {
          const seeded = await db.prepare("SELECT value FROM settings WHERE key = ?").bind("seeded").first<{ value: string }>();
          if (!seeded) {
            for (const item of seedItems()) {
              await insertItem(item);
            }
            await db
              .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)")
              .bind("seeded", "1")
              .run();
          }
        }
        for (let i = 0; i < RELEASE_CHECKS.length; i += 1) {
          await db
            .prepare("INSERT OR IGNORE INTO release_checks (id, done, updated_at) VALUES (?, 0, NULL)")
            .bind(i)
            .run();
        }
      })();
    }
    await ready;
  }

  async function insertItem(item: HostedItem): Promise<void> {
    await db
      .prepare(
        `INSERT INTO items (id, title, url, body, kind, visibility, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        item.id,
        item.title,
        item.url,
        item.body,
        item.kind,
        item.visibility,
        item.sortOrder,
        item.createdAt,
        item.updatedAt,
      )
      .run();
  }

  function rowToItem(row: Record<string, unknown>): HostedItem {
    return {
      id: String(row.id),
      title: String(row.title),
      url: row.url == null ? null : String(row.url),
      body: row.body == null ? null : String(row.body),
      kind: row.kind as ItemKind,
      visibility: row.visibility as ItemVisibility,
      sortOrder: Number(row.sort_order),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  return {
    kind: "d1",
    async listItems() {
      await ensure();
      const result = await db
        .prepare("SELECT * FROM items ORDER BY sort_order ASC, title ASC")
        .all<Record<string, unknown>>();
      return (result.results ?? []).map(rowToItem);
    },
    async getItem(id) {
      await ensure();
      const row = await db.prepare("SELECT * FROM items WHERE id = ?").bind(id).first<Record<string, unknown>>();
      return row ? rowToItem(row) : null;
    },
    async createItem(input) {
      await ensure();
      const max = await db.prepare("SELECT MAX(sort_order) AS n FROM items").first<{ n: number | null }>();
      const createdAt = nowIso();
      const item: HostedItem = {
        id: randomId(),
        ...input,
        sortOrder: (max?.n ?? -1) + 1,
        createdAt,
        updatedAt: createdAt,
      };
      await insertItem(item);
      return item;
    },
    async updateItem(id, input) {
      await ensure();
      const existing = await this.getItem(id);
      if (!existing) return null;
      const updatedAt = nowIso();
      await db
        .prepare(
          `UPDATE items SET title = ?, url = ?, body = ?, kind = ?, visibility = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(input.title, input.url, input.body, input.kind, input.visibility, updatedAt, id)
        .run();
      return { ...existing, ...input, updatedAt };
    },
    async deleteItem(id) {
      await ensure();
      const result = await db.prepare("DELETE FROM items WHERE id = ?").bind(id).run();
      return (result.meta.changes ?? 0) > 0;
    },
    async moveItem(id, direction) {
      await ensure();
      const items = await this.listItems();
      const index = items.findIndex((item) => item.id === id);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swapWith < 0 || swapWith >= items.length) return;
      const current = items[index]!;
      const other = items[swapWith]!;
      await db.batch([
        db.prepare("UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ?").bind(other.sortOrder, nowIso(), current.id),
        db.prepare("UPDATE items SET sort_order = ?, updated_at = ? WHERE id = ?").bind(current.sortOrder, nowIso(), other.id),
      ]);
    },
    async listChecks() {
      await ensure();
      const result = await db
        .prepare("SELECT id, done, updated_at FROM release_checks ORDER BY id ASC")
        .all<{ id: number; done: number; updated_at: string | null }>();
      const map = emptyChecks();
      for (const row of result.results ?? []) {
        map.set(row.id, { done: row.done === 1, updatedAt: row.updated_at });
      }
      return checksFromMap(map);
    },
    async setCheck(id, done) {
      await ensure();
      if (id < 0 || id >= RELEASE_CHECKS.length) return null;
      const updatedAt = nowIso();
      await db
        .prepare("INSERT OR REPLACE INTO release_checks (id, done, updated_at) VALUES (?, ?, ?)")
        .bind(id, done ? 1 : 0, updatedAt)
        .run();
      return { id, text: RELEASE_CHECKS[id]!, done, updatedAt };
    },
    async getSetting(key) {
      await ensure();
      const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
      return row?.value ?? null;
    },
    async setSetting(key, value) {
      await ensure();
      await db
        .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)")
        .bind(key, value)
        .run();
    },
  };
}

export function parseItemInput(form: URLSearchParams): ItemInput | { error: string } {
  const title = (form.get("title") ?? "").trim();
  const urlRaw = (form.get("url") ?? "").trim();
  const bodyRaw = (form.get("body") ?? "").trim();
  const kind = form.get("kind");
  const visibility = form.get("visibility");
  if (!title) return { error: "Title is required." };
  if (title.length > 160) return { error: "Title is too long." };
  if (kind !== "link" && kind !== "note" && kind !== "project") {
    return { error: "Kind must be link, note, or project." };
  }
  if (visibility !== "public" && visibility !== "admin") {
    return { error: "Visibility must be public or admin." };
  }
  let url: string | null = urlRaw || null;
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { error: "URL must start with http:// or https://." };
      }
    } catch {
      return { error: "URL is not valid." };
    }
  }
  if ((kind === "link" || kind === "project") && !url) {
    return { error: "Links and projects need a URL." };
  }
  if (bodyRaw.length > 4000) return { error: "Notes are too long." };
  return {
    title,
    url,
    body: bodyRaw || null,
    kind,
    visibility,
  };
}
