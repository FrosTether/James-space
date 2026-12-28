export const STYLES = `
:root {
  color-scheme: light dark;
  --bg: #f4efe6;
  --bg-elev: #fffaf3;
  --ink: #1c1915;
  --muted: #5e574c;
  --line: #d9cfc0;
  --accent: #9a3412;
  --accent-2: #0f766e;
  --warn: #b45309;
  --ok: #047857;
  --shadow: 0 18px 40px rgba(48, 32, 12, 0.08);
  --radius: 18px;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Times New Roman", serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #141210;
    --bg-elev: #1d1916;
    --ink: #f6efe4;
    --muted: #b7ad9f;
    --line: #3a332c;
    --accent: #fb923c;
    --accent-2: #5eead4;
    --warn: #fbbf24;
    --ok: #34d399;
    --shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  background:
    radial-gradient(1200px 500px at 10% -10%, rgba(154, 52, 18, 0.12), transparent 50%),
    radial-gradient(900px 400px at 100% 0%, rgba(15, 118, 110, 0.12), transparent 46%),
    var(--bg);
  color: var(--ink);
  min-height: 100vh;
}
a { color: var(--accent); }
.wrap { width: min(1080px, calc(100% - 32px)); margin: 0 auto; padding: 28px 0 64px; }
.top {
  display: flex; justify-content: space-between; gap: 16px; align-items: flex-start;
  margin-bottom: 28px;
}
.brand { display: flex; flex-direction: column; gap: 4px; }
.brand strong { font-size: 1.6rem; letter-spacing: -0.03em; }
.brand span, .muted, .note { color: var(--muted); }
.nav { display: flex; gap: 8px; flex-wrap: wrap; }
.nav a, .btn, button, .chip {
  font: inherit;
  border: 1px solid var(--line);
  background: var(--bg-elev);
  color: var(--ink);
  border-radius: 999px;
  padding: 8px 14px;
  text-decoration: none;
  cursor: pointer;
}
.btn.primary, button.primary { background: var(--accent); color: #fffaf3; border-color: transparent; }
.btn.ghost { background: transparent; }
.hero, .card, .panel {
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
.hero { padding: 28px; margin-bottom: 20px; }
.hero h1 { margin: 0 0 8px; font-size: clamp(2rem, 4vw, 3.2rem); letter-spacing: -0.04em; }
.grid { display: grid; gap: 16px; }
.grid.two { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.card, .panel { padding: 20px; }
.card h2, .panel h2, .card h3 { margin-top: 0; }
.kicker {
  text-transform: uppercase; letter-spacing: 0.12em; font-size: 0.75rem;
  color: var(--accent-2); font-family: ui-sans-serif, system-ui, sans-serif;
}
.actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0; }
.disclosure {
  font-size: 0.92rem; color: var(--muted); border-top: 1px solid var(--line);
  padding-top: 12px; margin: 12px 0 0;
}
.item-list { display: grid; gap: 12px; }
.item {
  display: flex; justify-content: space-between; gap: 12px; align-items: flex-start;
  padding: 14px 0; border-bottom: 1px solid var(--line);
}
.item:last-child { border-bottom: 0; }
.meta { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.85rem; color: var(--muted); }
.badge {
  display: inline-flex; align-items: center; border-radius: 999px; padding: 2px 8px;
  border: 1px solid var(--line); font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.75rem;
}
.badge.public { color: var(--ok); }
.badge.admin { color: var(--warn); }
.metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
.metric { padding: 14px; border: 1px solid var(--line); border-radius: 14px; }
.metric strong { display: block; font-size: 1.4rem; }
form.stack, .stack { display: grid; gap: 12px; }
label { display: grid; gap: 6px; font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.92rem; }
input, select, textarea {
  font: inherit; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--line);
  background: var(--bg); color: var(--ink);
}
textarea { min-height: 110px; resize: vertical; }
.tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.tabs a[aria-current="page"] { background: var(--ink); color: var(--bg); border-color: var(--ink); }
table { width: 100%; border-collapse: collapse; font-family: ui-sans-serif, system-ui, sans-serif; font-size: 0.92rem; }
th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
.flash { padding: 12px 14px; border-radius: 12px; margin-bottom: 16px; border: 1px solid var(--line); }
.flash.error { border-color: #b91c1c; }
.flash.ok { border-color: var(--ok); }
pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
pre {
  overflow: auto; padding: 14px; border-radius: 12px; background: var(--bg);
  border: 1px solid var(--line); white-space: pre-wrap;
}
.checks { display: grid; gap: 10px; }
.check {
  display: flex; gap: 10px; align-items: flex-start; padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.footer { margin-top: 28px; color: var(--muted); font-size: 0.92rem; }
.row-actions { display: flex; flex-wrap: wrap; gap: 6px; }
@media (max-width: 720px) {
  .top, .item { flex-direction: column; }
  table, thead, tbody, th, td, tr { display: block; }
  thead { display: none; }
  td { border: 0; padding: 4px 0; }
  tr { border-bottom: 1px solid var(--line); padding: 10px 0; }
}
`;
