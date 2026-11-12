# FounderOS deploy

## Vercel (Geneology production pipeline)

FounderOS lives at `Geneology/admin-hub` so it reuses the former admin-hub
Vercel project: same git repo, same Root Directory (`admin-hub`), push to
deploy. Framework is Next.js (`vercel.json`).

Set these in the Vercel project env (Production), then redeploy:

- `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` — Tedora project
- `DATABASE_URL` — Supabase pooler URI when using the Postgres data path (`CLOUD_MIGRATION.md`)
- `LEGACYAI_SECURE_COOKIES=1`
- `LEGACYAI_SESSION_SECRET` — long random string
- Remove obsolete `VITE_SUPABASE_*` keys from the old SPA

Auth → Redirect URLs in Supabase must include `https://<admin-domain>/auth/callback`.

---

# FounderOS on a VPS

This is the runbook for putting the Tedora admin (FounderOS) online at
`https://<admin-domain>` on a fresh Ubuntu 22.04/24.04 box. The app keeps
serving on `127.0.0.1:4100`; Caddy terminates TLS so the browser hop is
encrypted and the operator signs in through the Tedora Supabase magic link.

Checkout path on the VPS can be `/opt/founderos` cloned from this monorepo
subdirectory, or a worktree of `Geneology` with `admin-hub` as the app root.

```
browser ── https ──▶ Caddy :443 ── http ──▶ node :4100 ──▶ Supabase (Tedora project)
```

## 1. Server + DNS

```sh
# adduser founderos && usermod -aG sudo founderos   # non-root runner
curl https://getcaddy.com | sudo bash -s caddy      # or: sudo apt install caddy (Ubuntu 24.04 universe)
# DNS (static A record):  admin.example.com  →  this VPS IP
```

Node 20+ (Next 14 punishes pre-18.17):

```sh
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

## 2. Check out + configure

```sh
sudo mkdir -p /opt/founderos && sudo chown founderos: /opt/founderos
sudo -u founderos git clone <repo-or-worktree-url> /opt/founderos
cd /opt/founderos && sudo -u founderos npm ci
```

`.env.local` (next to `package.json`, stays out of git):

```sh
SUPABASE_URL=            # ← Tedora project URL (same values as portfolio-site/.env)
SUPABASE_ANON_KEY=       # ← Tedora public/publishable key (browser-side key; safe here)
SUPABASE_SERVICE_ROLE_KEY=   # ← server-only; required for /funnel reads + whitelist checks
LEGACYAI_SECURE_COOKIES=1    # cookie Secure flag behind the TLS proxy
# LEGACYAI_HOST / PORT already handled by the systemd unit (127.0.0.1:4100)
# LEGACYAI_SESSION_SECRET — minted by the app on first boot, don't pre-set
```

## 3. Supabase dashboard (one visit)

1. **Auth → URL Configuration → Redirect URLs**: add
   `https://admin.example.com/auth/callback` — the magic-link return trip
   (also add the localhost one if used while staging).
2. **Auth → Rate limits / SMTP**: Supabase's default email sender works from
   cold; wire custom SMTP (shared Resend `RESEND_API_KEY` from admin-hub) when
   volume picks up.

## 4. Build + run

```sh
sudo -u founderos npm run build                # writes .next/
sudo cp deploy/founderos.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now founderos
journalctl -u founderos -f                     # expect "Tedora sign-in configured · listening on 127.0.0.1:4100"
```

## 5. TLS in front

```sh
sudo cp deploy/Caddyfile.tedora.admin.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile                 # swap in the real hostname
sudo systemctl enable --now caddy
sudo ufw allow 'OpenSSH' && sudo ufw allow 80,443/tcp && sudo ufw enable
```

First open of the site issues the certificate; operator login then works
exactly like staging (`tedora_admins` whitelist enforced at
`/api/auth/session`).

## 6. Upgrades

```sh
cd /opt/founderos && sudo -u founderos git pull
sudo -u founderos npm ci
sudo -u founderos npm run build
sudo systemctl restart founderos
```

## Sanity list / gotchas

- **Firewall**: only 22/80/443 open. Port 4100 stays loopback-only —
  `ss -tlnp | grep 4100` must show `127.0.0.1`, never `0.0.0.0`.
- **Supabase redirect allowlist is per-origin.** A staging URL outside the
  allowlist bounces the magic link to the Site URL and the token exchange
  fails with "access token missing".
- **Cookies + CSRF**: same-origin checks in `middleware.ts` read the
  `x-forwarded-*` headers Caddy sets; do not add a second proxy that strips
  them (nginx needs the `proxy_set_header` block from the Caddyfile equivalent).
- **Sensitive lib** (`SECURE_COOKIES`, session secret, service-role key) lives
  in the Tedora project; an `.env.local` leak there is the only crown-jewel
  risk — keep backups out of shared buckets.
- **Backups**: the SQLite data dir under `~founderos` gets nothing written by
  these routes yet (read-only connector), so an OS-level GCS/rsync snapshot
  suffices until write paths land.
- **Rolling secrets**: rotating `SUPABASE_SERVICE_ROLE_KEY` in Supabase needs
  the same update in `.env.local` + `systemctl restart founderos`.
