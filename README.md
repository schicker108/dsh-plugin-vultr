# Vultr for DSH — credits box + one-key API access

A [DeepSeek Harness](https://github.com/like-study1/Oh-My-DSH) bundle with two
features:

1. **Vultr API access** — seeds the **Vultr Cloud Inference** model provider
   (`Settings → Models`), so a fresh install needs **one pasted API key** to chat
   on Vultr's Serverless models: 16 verified chat models with descriptions and
   per-1M prices, endpoint and compat flags pre-configured.
2. **Vultr Credits box** — a sidebar footer box (between the Cline Credits box and
   the ClineBot quota box, `order: 15`) showing the dashboard's **Remaining
   Credit** — the end figure, not the calculation — plus this month's Serverless
   usage (`27.4M in · 165.7K out · $1.45`) underneath.

![Vultr Credits box in the sidebar footer](docs/sidebar-credits-box.png)

## Quick start (other users)

1. Install this bundle (see **Install** below).
2. **Get the Serverless key** (Vultr dashboard, see the full walk-through
   below): *Serverless → your subscription → API Key* → **Copy API Key**.
3. In DSH: **Settings → Models → Vultr Cloud Inference** → paste the key.
4. Optional — light up the credit box with an account key (walk-through below),
   stored as `VULTR_ACCOUNT_API_KEY`. Without it the box says *"API key
   rejected"* while the models keep working.

Chat models: pick any `vultr/…` model in the composer. Done.

## Works in the web GUI and the desktop app

Yes — on this machine both surfaces run the **same profile** the bundle is
installed in:

| Surface | Runs | Profile |
|---|---|---|
| Web GUI | `dsh bin.js --profile dshdesktop` (verified: the process behind the GUI's port) | `dshdesktop` |
| Desktop app | `DSHDesktop/src/main.js:35` → spawns `dsh --profile dshdesktop` | `dshdesktop` |

One install covers both: a bundle installed into `dshdesktop` is loaded by the
Electron app **and** the web server alike (the `web` profile on this machine is
an empty spare). Nothing in the bundle is web-only — the host half is plain
Node (`node:fs`/`fetch`), the client half registers a standard slot that both
front-ends render. Client changes need a hard refresh (Ctrl+Shift+R) in
whichever surface you are looking at.

## Where to get the keys in the Vultr dashboard

Both keys come from **https://my.vultr.com** — log in first.

### 1. Serverless Inference key (required — powers the models)

This is the key the Models card asks for (`VULTR_API_KEY`, starts with `WRA6…`):

1. In the left sidebar open **Serverless → Inference** (or *Cloud Inference*).
2. Open your subscription — on a fresh account click **Create Subscription**,
   give it a name (e.g. `dsh-inference`), and wait for status *Active*.
3. Open the subscription's **Overview** tab.
4. Under **API Key**, click **Copy API Key**.

> The key is shown only until you leave this page — copy it now. Vultr charges
> per token; the subscription itself costs nothing until you call the API.

### 2. Account key (optional — powers the credit box)

Needed only for the Remaining-Credit box (`VULTR_ACCOUNT_API_KEY`):

1. Click your **user name** in the top navigation bar → **API**
   (direct: https://my.vultr.com/settings/#settingsapi).
2. If not yet enabled: click **Enable API Access** for your organization.
3. Under **API Keys** click **Create API Key** (per-user *Personal* key — it is
   account-wide and can read billing).
4. Name it (e.g. `dsh-credit-box`), leave expiry as *never* unless you prefer
   otherwise, click **Generate API Key** → **Copy to Clipboard**.

> The console **conceals the key after this step — you cannot view it again**;
> store it right away.

### 3. IP restriction on the account key (why the box can go red later)

Vultr personal keys carry an **Access Control List** (*user menu → API* → key
row → **Access Control List**): `Any IPv4` / `Any IPv6` toggles plus per-subnet
entries. With a **single-IP** entry and a **dynamic** ISP address, the key stops
being accepted the day your IP changes — Vultr answers
`401 Unauthorized IP address: <your-ip>` and the box shows
**"key IP-restricted ↗"** (measured incident 2026-12-18: allowlist held
`62.87.103.190/32`, the ISP rotated the line to `62.87.103.147` → refused).

Fix once, pick your exposure:

| ACL choice | Effect |
|---|---|
| **`62.87.103.0/24`** (recommended) — add your ISP's subnet: **Add IP to Allowlist → `x.x.x.0/24`** | Survives rotation *within* that pool; key stays meaningfully restricted (≈250 of 4B addresses). Widen to `/16` if your ISP hands out a broader range. |
| **`Any IPv4` (`0.0.0.0/0`)** — the powered-off toggle | Never breaks for any IP again — but the key becomes valid **from anywhere on earth**. Vultr personal keys are full account scope (they can create/delete billable resources), so treat this as accepting "the key = the account" if it ever leaks. |

After saving: the box turns green **by itself within ≤10 minutes** (or when
the window regains focus) — no restart, no code change, no DSH-side edit.

### Where to paste them

Paste the **Serverless key** into DSH: **Settings → Models → Vultr Cloud
Inference → API key**.

The **account key** (and optionally the Serverless key as a fallback) goes into
`~/.dsh/.credentials.yaml`:

```yaml
refs:
  VULTR_API_KEY: WRA6…            # Serverless key (models + usage)
  VULTR_ACCOUNT_API_KEY: GQVU…    # account key (credit balance)
```

Restart or wait a moment — the box picks the key up automatically.

## The two keys (measured, not assumed)

The two Vultr key kinds are **not interchangeable** — walk-throughs for getting
both are above (§ *Where to get the keys*):

| Key | `api.vultr.com/v2/*` (billing, subscription & usage) | `api.vultrinference.com` chat |
|---|---|---|
| account key → `VULTR_ACCOUNT_API_KEY` | **200** ✓ | 401 ✗ |
| Serverless subscription key → `VULTR_API_KEY` | 401 ✗ | **200** ✓ |

So: the **Serverless key powers the chat models — only** (measured 2026-12-18:
it is refused on *every* `/v2/*` endpoint, list included); the **account key**
powers the credit box **and** the usage line, which the route reads with the
account key (`VULTR_ACCOUNT_API_KEY` preferred, `VULTR_API_KEY` as fallback —
both succeed on `/v2/*` only for the account key).
Store them in `~/.dsh/.credentials.yaml` under `refs:` (or the environment):

```yaml
refs:
  VULTR_API_KEY: WRA6…            # Serverless Inference key (chat models only)
  VULTR_ACCOUNT_API_KEY: GQVU…    # account key (credit box + usage line)
```

The box prefers `VULTR_ACCOUNT_API_KEY`, then `VULTR_API_KEY`.

## Where the numbers come from

Free, authoritative endpoints — no probe request, no spending, no session:

```
GET https://api.vultr.com/v2/account        → balance, pending_charges
GET https://api.vultr.com/v2/inference      → subscriptions[].id
GET https://api.vultr.com/v2/inference/{id}/usage
             → per-model tokens + prices (cents per 1M)
```

**Remaining Credit** is the Billing page's own arithmetic — the box prints the
end figure, the calculation lives in the tooltip:

```
Account Balance  $10.00
− Charges This Month  $1.36
= Remaining Credit  $8.64     ← the box shows this
```

`account.balance` is **signed**: `< 0` = credit you can spend (`available =
−balance`), `0` = paid in full, `> 0` = you owe that much (red "payment due").
`remaining = max(0, available − charges)`; if charges exceed the balance the box
shows amber `$0.00` "charges use up the balance" and the tooltip spells out the
overshoot. The balance-only figure stays in the payload as `available`.

**Usage** has no cost endpoint — Vultr does not expose one — so the box computes
it from the token rows the console uses, then **ceils to whole cents** exactly as
the console does (rows sum to 43.2678¢ → console prints **$0.44**; plain rounding
would print $0.43 and look wrong beside the dashboard). The tooltip shows both
the exact sub-cent figure and the ceiling.

| Box state | Shows |
|---|---|
| credit, charges < balance | green `$8.64` · "remaining credit · $1.36 charges this month ↗" · usage line |
| charges ≥ balance | amber `$0.00` · "charges use up the balance ↗" |
| balance > 0 (owed) | red amount · "payment due ↗" |
| no credit / no charges | amber `$0.00` · "no credit balance ↗" |
| account key missing/rejected | red `—` · "API key rejected ↗" (models still work) |
| key IP-restricted | red `—` · "key IP-restricted ↗"; tooltip shows Vultr's own `Unauthorized IP address: …` sentence — fix in the Vultr console's **Access Control List** (§ *IP restriction on the account key*): add your ISP's `/24`, or `Any IPv4` for never-break-again |
| no key at all | amber `—` · "no API key ↗", names the credential |
| unreachable | muted `—` · "unavailable" |

Host cache 10 min (`?refresh=1` bypasses); the box refetches every 5 min and on
window focus. Clicking opens https://my.vultr.com/billing/. The route is
read-only and never returns a key or account PII — only the billing numbers —
behind the same trust gate as other local bundles (connection service, else
same-origin + loopback).

## The seed (Vultr API access details)

On activation the bundle writes the `vultr` route into the `llm-pi-ai` user
layer — the exact write the Models page itself performs:

- endpoint `https://api.vultrinference.com/v1`, `openai-completions`,
  `VULTR_API_KEY`, display name *Vultr Cloud Inference*;
- `compat`: no developer role, no reasoning-effort parameter (the endpoint
  rejects both);
- **16 chat models** (`GET /v1/models`, text-output only) with context windows,
  token limits and descriptions carrying Vultr's own per-1M prices.

Seeding is **idempotent and non-destructive**: a route that already exists is
never touched (only the absence of the route triggers the write), and a route key
the llm runtime's directory already owns is refused with one warning instead of
shadowed — the same guard `dsh-plugin-clinepass` uses. The table lives in
`route.js`; a missing model appears after a refresh of the card's model list or a
table update.

## Install

**From GitHub** (after the repo is published): DeepSeek Harness → **Plugins →
Add plugin** → paste:

```
git+https://github.com/schicker108/dsh-plugin-vultr.git
```

**DSH Plugin Marketplace**: this repository is tagged with the GitHub topic
[`dsh-plugin`](https://github.com/topics/dsh-plugin) — the marketplace's CI
scans that topic every ~2 hours and merges new repos into its index
automatically (no application needed), after which the plugin appears as an
installable card in **Settings** of every DSH with
*dsh-plugin-marketplace* installed. **Listed since 2026-12-18**: present in the
marketplace's live `registry.json` and shown as an installable card (verified
in a running DSH's Settings):

![dsh-plugin-vultr card in the DSH Plugin Marketplace](docs/marketplace-card.png)

The separate, curated
[DSH.SO index](https://cdn.dsh.so/market/index.json) ("Install-Verified &
Security-Audited") is submission-based and does not list it.

**Local development link**: `install_bundle` with the spec
`link:D:/DeepseekHarness/_plugins/vultr-credits` (this checkout). The profile
only references the bundle — all editable truth stays in this folder.

Client-side changes need a hard refresh (Ctrl+Shift+R). Revert: remove
`@local/vultr-credits` in the plugin manager — the box disappears and the seeded
Models route stays (it is ordinary user configuration).

## Verify

Self-contained, no harness needed:

```
npm test          # node --test tests/route.test.js — seed payload facts
```

(Workspace development also runs the full proof harness — host route, trust
gates, usage ceiling, seed behavior, every rendered state —
`node D:\DeepseekHarness\_build\verify-vultr-credits.mjs`, which ends in
`ALL CHECKS PASSED`. It is not shipped in the repo.)

Live check against a running host, or directly:

```
curl -H "Authorization: Bearer $VULTR_ACCOUNT_API_KEY" https://api.vultr.com/v2/account
```

## Files

| File | Role |
|---|---|
| `index.js` | host: credentials, `/v2/account` + usage reads, cache, trust gate, `settings` seed, `/vultr-credits/status` |
| `route.js` | Vultr provider facts + `buildVultrRouteProfile()` (pure, testable) |
| `client.js` | sidebar footer box, polling, stylesheet, slot registration (`order: 15`) |
| `cordis.patch.yml` | loader row (`id: vultr-credits`) |
| `tests/route.test.js` | in-repo seed-payload proof (`npm test`) |
| `locale/en.json`, `docs/DETAIL.md`, `docs/sidebar-credits-box.png` | plugin detail page: title, detail document, real screenshot |
| `icon.svg` | plugin icon |
| `../../_build/verify-vultr-credits.mjs` | full workspace proof harness (not shipped) |

## License

MIT
