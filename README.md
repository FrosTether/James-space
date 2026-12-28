# James Space

Public hub and authenticated admin panel for [james.finux.tech](https://james.finux.tech). The Worker is named `james-space` and is meant to deploy to Cloudflare Workers on that custom domain.

The public page hosts James's links, drops, and projects, and features the **Little Lifts · Bellevue, OH 44811** campaign. `/admin` is a server-rendered panel for James (`jamesguy41956@gmail.com`) with hosted-item CRUD, share templates, donation locations, and the handoff release checklist.

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars
# edit .dev.vars and set ADMIN_PASSWORD and SESSION_SECRET
npx wrangler d1 migrations apply james-space --local
npm run dev
```

Open `http://localhost:8787/` for the public hub and `http://localhost:8787/admin` for the panel.

If D1 and KV bindings are absent, the Worker uses an in-memory store so tests and a bare local fetch still work. `wrangler dev` with this repo's `wrangler.toml` binds local D1.

## Checks

```sh
npm run typecheck
npm test
npm run build
```

## Cloudflare setup

These steps assume the `finux.tech` zone is already on the Cloudflare account that will own the Worker. The D1 database `james-space` is `ba3db2d3-6584-49bc-89f6-42bb72ee3c03`, and `james.finux.tech` is attached as a Worker custom domain.

### 1. Create the D1 database

The production database already exists. To recreate it:

```sh
npx wrangler d1 create james-space
```

Copy the returned `database_id` into `wrangler.toml`.

Optional KV fallback (only needed if you prefer KV over D1):

```sh
npx wrangler kv namespace create JAMES_SPACE
```

Then add a `[[kv_namespaces]]` binding named `KV`. D1 is the primary store.

### 2. Apply migrations

```sh
npx wrangler d1 migrations apply james-space --local
npx wrangler d1 migrations apply james-space --remote
```

The Worker also runs `CREATE TABLE IF NOT EXISTS` on first D1 use, so a missing migration does not brick the panel. Prefer the migration commands above for production.

### 3. Set secrets

Never commit real passwords, hashes, or session secrets.

```sh
npx wrangler secret put SESSION_SECRET
npm run hash-password -- 'choose-a-long-password'
npx wrangler secret put ADMIN_PASSWORD_HASH
```

Paste the `pbkdf2$...` value from `hash-password` when Wrangler asks for `ADMIN_PASSWORD_HASH`.

`ADMIN_PASSWORD` is accepted as a Worker secret for simpler setups, but `ADMIN_PASSWORD_HASH` is preferred. `ADMIN_EMAIL` defaults to `jamesguy41956@gmail.com` and is set as a non-secret var in `wrangler.toml`.

First-run setup on a public host stays closed until a password secret exists. To allow the `/admin` setup form on the deployed host, also set:

```sh
npx wrangler secret put SETUP_TOKEN
```

Local `wrangler dev` on localhost can complete setup without `SETUP_TOKEN` when no password is configured.

### 4. Deploy and attach james.finux.tech

`wrangler.toml` already declares the custom domain:

```toml
[[routes]]
pattern = "james.finux.tech"
custom_domain = true
```

Deploy:

```sh
npx wrangler deploy
```

Wrangler creates the DNS record and certificate for `james.finux.tech` when the zone is on the same account. Confirm:

```sh
npx wrangler deployments list
curl -I https://james.finux.tech/
curl -I https://james.finux.tech/admin
```

You can also attach the hostname in the dashboard: Workers & Pages → `james-space` → Settings → Domains & Routes → Add → Custom Domain → `james.finux.tech`.

### 5. Sign in

Visit `https://james.finux.tech/admin` and sign in with `ADMIN_EMAIL` and the password used to create `ADMIN_PASSWORD_HASH`.

## Security notes

- Admin sessions use a signed HttpOnly cookie (`SameSite=Lax`, `Secure` on HTTPS).
- Admin mutations require the session CSRF token.
- Little Lifts links always use `target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"`.
- Public campaign URLs never receive session values, account identifiers, or admin credentials.
- A public Little Lifts link does not grant `/admin` access.

## Optional KV

If `DB` is not bound and `KV` is bound, the Worker stores items, checklist state, and settings in the KV namespace under `james-space:v1`.
