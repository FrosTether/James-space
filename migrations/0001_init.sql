-- Hosted links, notes, and projects managed from /admin.
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT,
  body TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('link', 'note', 'project')),
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'admin')),
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_items_visibility_sort ON items (visibility, sort_order);

-- Release checklist from the Little Lifts handoff (6 items).
CREATE TABLE IF NOT EXISTS release_checks (
  id INTEGER PRIMARY KEY,
  done INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);

-- App settings, including a password hash created by the setup flow.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
