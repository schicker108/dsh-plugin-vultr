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

## Quick start (other users)

1. Install this bundle (see **Install** below).
2. Open **Settings → Models**, find the **Vultr Cloud Inference** card, and
   paste your **Serverless Inference API key** — the key from
   *Serverless → Manage (dsh-inference) → API Key* (starts with `WRA6…`).
   The card is seeded on activation; the models are already listed.
3. Optional — to light up the credit box: add an **account-scoped** API key as
   `VULTR_ACCOUNT_API_KEY` (see **The two keys** below). Without it the box says
   *"API key rejected"* while the models keep working.

Chat models: pick any `vultr/…` model in the composer. Done.

## The two keys (measured, not assumed)

The two Vultr key kinds are **not interchangeable**:

| Key | `api.vultr.com/v2/account` (billing) | `api.vultrinference.com` chat & usage |
|---|---|---|
| account key → `VULTR_ACCOUNT_API_KEY` | **200** ✓ | 401 ✗ |
| Serverless subscription key → `VULTR_API_KEY` | 401 ✗ | **200** ✓ |

So: the **Serverless key** powers the model provider and the usage line; the
**account key** (Vultr console → *Settings → API keys*) powers the credit box.
Store them in `~/.dsh/.credentials.yaml` under `refs:` (or the environment):

```yaml
refs:
  VULTR_API_KEY: WRA6…            # Serverless Inference key (models + usage)
  VULTR_ACCOUNT_API_KEY: GQVU…    # account key (credit balance only)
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

Workspace proof harness (host route, trust gates, usage ceiling, seed behavior,
every rendered state):

```
node D:\DeepseekHarness\_build\verify-vultr-credits.mjs   # ALL CHECKS PASSED
```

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
| `locale/en.json`, `icon.svg` | plugin detail metadata |
| `../../_build/verify-vultr-credits.mjs` | full workspace proof harness |

## License

MIT
