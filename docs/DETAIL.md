![Vultr Credits box in the sidebar footer: $8.26 remaining credit, $1.74 charges this month, and the Serverless usage line](sidebar-credits-box.png)

## What it does

**Vultr API access** — on install it seeds the *Vultr Cloud Inference* card in
Settings → Models: endpoint, protocol, compat flags and 16 chat models with
descriptions and prices are pre-filled. The only thing left for you: paste your
Serverless Inference API key (from Vultr: *Serverless → your subscription → API
Key*).

**Vultr Credits box** — the sidebar footer shows the Billing page's own end
figure: *Account Balance − Charges This Month = Remaining Credit*, plus this
month's Serverless usage underneath (`27.4M in · 165.7K out · $1.45`). Clicking
the box opens https://my.vultr.com/billing/.

## Keys (two kinds, not interchangeable)

| Key | What it powers |
|---|---|
| Serverless Inference key → `VULTR_API_KEY` | the model provider + the usage line |
| account key → `VULTR_ACCOUNT_API_KEY` | the credit balance box |

Account key: Vultr Console → your name (top right) → *API* → *Enable API
Access* → *Create API Key* → copy it (shown once). Without it the box says
"API key rejected" while the models keep working.

## Limits

Read-only billing numbers only — never your keys or account details. The credit
box refreshes every 5 minutes (host cache 10 min). Credit read requires an
account-scoped key; usage requires the Serverless subscription key.
