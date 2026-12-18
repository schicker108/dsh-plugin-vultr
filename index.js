/**
 * Host half of @local/vultr-credits.
 *
 * Vultr answers the credit question from one free, authoritative endpoint —
 * no probe request, no web session, no spending:
 *
 *   GET https://api.vultr.com/v2/account
 *   Authorization: Bearer ${VULTR_API_KEY}
 *   -> {"account":{"balance":-100.55,"pending_charges":60.25,
 *                  "last_payment_date":"...","last_payment_amount":-1.25, ...}}
 *
 * `balance` is a SIGNED number (Vultr console, vultr-cli docs and live probes
 * all agree on this convention):
 *
 *   balance <  0   credit in USD you can still spend  -> available = -balance
 *   balance == 0   paid in full, no credit
 *   balance >  0   you owe Vultr that many USD
 *
 * `pending_charges` is this month's unbilled charges — the dashboard's
 * "Charges This Month". The box headline is therefore the dashboard's own
 * **Remaining Credit**: available − charges (clamped at 0), i.e. $10.00 − $1.36
 * = $8.64 — the end figure, not the raw balance. The arithmetic stays in the
 * tooltip; `projected` keeps the unclamped result for the rare case where this
 * month's charges already exceed the credit.
 *
 * The route is read-only but not public: it applies the same trust gate as the
 * Cline Credits route (connection service first, then same-origin/loopback).
 *
 * ── Vultr API access (the second feature) ────────────────────────────────────
 * At activation the same bundle SEEDS the llm-pi-ai `vultr` provider route —
 * Serverless Inference endpoint, wire protocol, compat flags, and the 16 chat
 * models with descriptions and prices (see route.js) — writing exactly the
 * user-layer patch the Models settings page itself writes. A fresh install
 * therefore needs one step from the human: paste the Serverless Inference API
 * key into Settings → Models → Vultr. Seeding is idempotent and
 * non-destructive: a route that already exists (this machine included) is
 * never touched, and a route key the llm runtime's directory already owns is
 * refused with one warning instead of shadowed — the same guard
 * dsh-plugin-clinepass uses.
 *
 * Alongside the credit, the box shows this month's Serverless Inference usage.
 * There is NO cost endpoint — the console's "$0.44 of usage so far" is computed
 * from the per-model token/price rows:
 *
 *   GET https://api.vultr.com/v2/inference            -> subscriptions[].id
 *   GET https://api.vultr.com/v2/inference/{id}/usage
 *     -> usage.chat_by_model.current_month[]:
 *        { input_tokens, tokens (=output), cached_input_tokens,
 *          input_price, cache_read_price, output_price }   prices are CENTS per 1M
 *
 *   cost_cents = Σ [ (input - cached)*input_price
 *                  + cached*cache_read_price
 *                  + output*output_price ] / 1e6
 *
 * The exact sum here is 43.2678¢ but the console prints $0.44: it CEILS to whole
 * cents, so this reports Math.ceil(cost_cents)/100 to match the console exactly
 * (plain rounding would print $0.43 and read as a bug next to the dashboard).
 */
const ACCOUNT_URL = 'https://api.vultr.com/v2/account'
const INFERENCE_URL = 'https://api.vultr.com/v2/inference'
import { ROUTE_KEY, buildVultrRouteProfile } from './route.js'
// Two key kinds exist here, and they are NOT interchangeable:
//   VULTR_ACCOUNT_API_KEY — account-scoped key; the ONLY one /v2/account accepts
//                         (billing reads). From the Serverless/API-keys page.
//   VULTR_API_KEY — the inference-subscription key: works on
//                         api.vultrinference.com (chat) but 401s on billing.
// Prefer the account key; fall back for users whose main key is full-scope.
const KEY_NAMES = ['VULTR_ACCOUNT_API_KEY', 'VULTR_API_KEY']
const TIMEOUT_MS = 8000
const USAGE_TIMEOUT_MS = 8000
const TTL_MS = 10 * 60 * 1000

let cache = { at: 0, payload: null }

/** Seed's settings-poll timing; tests shrink it through __setSeedOptions. */
let seedAttempts = 30
let seedIntervalMs = 1000

export function apply(ctx) {
  const service = (name) => {
    try {
      const viaGet = typeof ctx?.get === 'function' ? ctx.get(name) : undefined
      if (viaGet) return viaGet
    } catch {
      /* strict context refuses get() for services this fiber does not inject */
    }
    try {
      return ctx ? ctx[name] : undefined
    } catch {
      return undefined
    }
  }

  const credentialRef = async (name) => {
    try {
      const mod = await import('@deepseek-ai/dsh-credentials')
      if (typeof mod?.credentialRef === 'function') return mod.credentialRef(name)
    } catch {
      /* standalone context without the credentials package */
    }
    return { type: 'env', name }
  }

  /** Credentials service, then ~/.dsh/.credentials.yaml, then the process env. */
  const resolveKey = async () => {
    const credentials = service('credentials')
    for (const name of KEY_NAMES) {
      if (credentials && typeof credentials.resolve === 'function') {
        try {
          const hit = await credentials.resolve(await credentialRef(name))
          if (hit?.value) return { name, value: hit.value, source: 'credentials' }
        } catch {
          /* miss on this name */
        }
      }
    }
    const home = process.env.DSH_HOME || process.env.USERPROFILE || process.env.HOME || ''
    if (home) {
      try {
        const fs = await import('node:fs/promises')
        const path = await import('node:path')
        const text = await fs.readFile(path.join(home, '.dsh', '.credentials.yaml'), 'utf8')
        for (const name of KEY_NAMES) {
          const match = text.match(new RegExp(`^\\s*${name}:\\s*(\\S+)\\s*$`, 'm'))
          if (match?.[1]) return { name, value: match[1], source: 'credentials-file' }
        }
      } catch {
        /* no credentials file */
      }
    }
    for (const name of KEY_NAMES) {
      const value = process.env[name]
      if (value) return { name, value: String(value), source: 'env' }
    }
    return null
  }

  const numberOrNull = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null)

  /** Vultr reports two-decimal USD; strip the float noise before formatting. */
  const cents = (value) => Math.round(value * 100) / 100

  const money = (value) => `${value < 0 ? '-' : ''}$${Math.abs(value).toFixed(2)}`

  const fetchAccount = async (key) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(ACCOUNT_URL, {
        headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
        signal: controller.signal,
      })
      const raw = await res.text().catch(() => '')
      let body = null
      try {
        body = JSON.parse(raw)
      } catch {
        body = null
      }
      // Vultr sends BOTH shapes: {"error":"Unauthorized IP address: …"} (plain
      // string) and {"error":{"message":…}} (object). Read both, or the real
      // sentence falls back to the generic default and hides the cause.
      const errorField = body?.error
      const apiError = typeof errorField === 'string'
        ? errorField
        : typeof errorField?.message === 'string' ? errorField.message : ''
      if (res.status === 401 || res.status === 403) {
        // Vultr refuses a key bound to other IPs with its own sentence — say
        // what to do about THAT, not "get a new key" (the key is fine).
        const ipBlocked = /Unauthorized IP address/i.test(apiError)
        return {
          ok: false,
          status: res.status,
          error: apiError || (res.status === 401 ? 'Invalid API token.' : 'Forbidden'),
          hint: ipBlocked
            ? 'This key has an IP restriction and your current public IP is not on it. In the Vultr console (user menu → API) edit the key to allow this IP or drop the restriction, or store a fresh unrestricted key as VULTR_ACCOUNT_API_KEY.'
            : res.status === 401
              ? 'Vultr rejected VULTR_API_KEY — issue a fresh API key in the Vultr console (Settings → API) and replace the credential.'
              : 'This API key is not allowed to read the account.',
        }
      }
      if (!res.ok) {
        return { ok: false, status: res.status, error: apiError || raw.slice(0, 160) || `HTTP ${res.status}` }
      }

      const balance = numberOrNull(body?.account?.balance)
      if (balance === null) return { ok: false, error: 'unexpected /v2/account shape: no numeric balance' }
      const pendingRaw = numberOrNull(body?.account?.pending_charges) ?? 0

      const available = balance < 0 ? cents(-balance) : 0
      const owed = balance > 0 ? cents(balance) : 0
      // The dashboard's Remaining Credit = Account Balance − Charges This Month,
      // clamped at 0 (credit cannot go negative; the excess shows as owed only
      // after Vultr bills it). `projected` keeps the raw subtraction.
      const remaining = available > 0 ? Math.max(0, cents(available - pendingRaw)) : 0
      const pending = cents(pendingRaw)
      const note = available > 0
        ? remaining === 0 && pending > 0
          ? `Vultr remaining credit is $0.00 — this month's charges ${money(pending)} exceed the ${money(available)} balance.`
          : `Vultr remaining credit is ${money(remaining)} — account balance ${money(available)}${pending > 0 ? ` minus ${money(pending)} charges this month` : ''}.`
        : balance > 0
          ? `Vultr account balance is ${money(cents(balance))} — that much is owed, there is no credit left.`
          : 'Vultr account balance is $0.00 — no remaining credit on the account.'
      return {
        ok: true,
        funded: available > 0,
        available,
        availableText: money(available),
        balance: cents(balance),
        balanceText: money(cents(balance)),
        pendingCharges: pending,
        pendingText: money(pending),
        projected: cents(available - pendingRaw),
        remaining,
        remainingText: money(remaining),
        owed,
        owedText: money(owed),
        lastPaymentDate: typeof body?.account?.last_payment_date === 'string' ? body.account.last_payment_date : null,
        lastPaymentAmount: numberOrNull(body?.account?.last_payment_amount),
        note,
      }
    } catch (err) {
      const aborted = err?.name === 'AbortError'
      return { ok: false, error: aborted ? `Account read timed out after ${TIMEOUT_MS} ms` : String(err?.message || err) }
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * This month's Serverless Inference usage. Vultr exposes no cost endpoint, so
   * the figure is computed from the per-model token/price rows the same way the
   * console does — then CEILed to whole cents, because the console's "$0.44"
   * equals ceil(43.2678¢) (rounding would print $0.43 and read as a bug).
   * Prices are cents per 1M tokens. Usage is best-effort: a failure here never
   * fails the credit read, it only omits the usage line.
   * {ok:true, present:true, inputTokens, outputTokens, costText, models, ...}
   * | {ok:true, present:false} | {ok:false, error}
   */
  const fetchUsage = async (key) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), USAGE_TIMEOUT_MS)
    try {
      const auth = { Authorization: `Bearer ${key}`, Accept: 'application/json' }
      const listRes = await fetch(INFERENCE_URL, { headers: auth, signal: controller.signal })
      if (!listRes.ok) {
        const raw = await listRes.text().catch(() => '')
        return { ok: false, status: listRes.status, error: raw.slice(0, 160) || `HTTP ${listRes.status}` }
      }
      const listBody = await listRes.json().catch(() => null)
      const subs = Array.isArray(listBody?.subscriptions) ? listBody.subscriptions : []
      if (subs.length === 0) return { ok: true, present: false, note: 'No Serverless Inference subscription on this account.' }

      let inputTokens = 0
      let outputTokens = 0
      let costCents = 0
      const models = new Set()
      let rows = 0
      for (const sub of subs) {
        if (!sub?.id) continue
        const uRes = await fetch(`${INFERENCE_URL}/${sub.id}/usage`, { headers: auth, signal: controller.signal })
        if (!uRes.ok) {
          // Do NOT swallow this into "no usage": a failed read must surface as
          // not-ok, not masquerade as a benign empty month.
          const raw = await uRes.text().catch(() => '')
          return { ok: false, status: uRes.status, error: raw.slice(0, 160) || `HTTP ${uRes.status}` }
        }
        const uBody = await uRes.json().catch(() => null)
        const month = uBody?.usage?.chat_by_model?.current_month
        if (!Array.isArray(month)) continue
        for (const row of month) {
          const inp = numberOrNull(row?.input_tokens) ?? 0
          const out = numberOrNull(row?.tokens) ?? 0
          const cached = numberOrNull(row?.cached_input_tokens) ?? 0
          const inPrice = numberOrNull(row?.input_price) ?? 0
          const cachePrice = numberOrNull(row?.cache_read_price) ?? 0
          const outPrice = numberOrNull(row?.output_price) ?? 0
          const nonCached = Math.max(inp - cached, 0)
          costCents += (nonCached * inPrice + cached * cachePrice + out * outPrice) / 1e6
          inputTokens += inp
          outputTokens += out
          if (row?.model) models.add(String(row.model))
          rows++
        }
      }
      if (rows === 0) return { ok: true, present: false, note: 'No usage recorded for the current month.' }
      const costUsd = Math.ceil(costCents) / 100
      return {
        ok: true,
        present: true,
        inputTokens,
        outputTokens,
        costUsd,
        costText: money(costUsd),
        costCentsExact: Math.round(costCents * 1e4) / 1e4,
        modelCount: models.size,
        note: `Serverless usage this month: ${inputTokens.toLocaleString('en-US')} input tokens, ${outputTokens.toLocaleString('en-US')} output tokens, ${money(costUsd)} so far.`,
      }
    } catch (err) {
      const aborted = err?.name === 'AbortError'
      return { ok: false, error: aborted ? `Usage read timed out after ${USAGE_TIMEOUT_MS} ms` : String(err?.message || err) }
    } finally {
      clearTimeout(timer)
    }
  }

  const writeJson = (res, code, body) => {
    try {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    } catch {
      /* socket already closed */
    }
  }

  const header = (req, name) => {
    const value = req?.headers?.[name]
    return Array.isArray(value) ? value[0] : value
  }

  const isLoopback = (address) => {
    const value = String(address || '').toLowerCase().replace(/^\[|\]$/g, '')
    return value === '' || value === 'localhost' || value === '::1'
      || value.startsWith('127.') || value.startsWith('::ffff:127.')
  }

  /** Read-only route, but not a public one: same rules the ClineBot plugin applies. */
  const isTrusted = (req) => {
    const connection = service('connection')
    if (connection && typeof connection.requestRejection === 'function') {
      try {
        const rejection = connection.requestRejection(req)
        return rejection === undefined ? null : { status: rejection, error: rejection === 401 ? 'Authentication required' : 'Forbidden' }
      } catch {
        return { status: 403, error: 'Forbidden' }
      }
    }
    if (header(req, 'sec-fetch-site') === 'cross-site') return { status: 403, error: 'Forbidden' }
    if (!isLoopback(req?.socket?.remoteAddress)) return { status: 403, error: 'Forbidden' }
    return null
  }

  const handler = async (req, res) => {
    if (String(req?.method || 'GET').toUpperCase() !== 'GET') {
      // answered before the trust gate, so `version` doubles as the reload probe
      return writeJson(res, 405, { ok: false, error: 'GET only', version: 'account-credit-v1' })
    }
    const denied = isTrusted(req)
    if (denied) return writeJson(res, denied.status, { ok: false, error: denied.error })

    const bypassCache = /[?&]refresh=1(?:&|$)/.test(String(req?.url || ''))
    const now = Date.now()
    if (!bypassCache && cache.payload) {
      if (now - cache.at < TTL_MS) return writeJson(res, 200, { ...cache.payload, cached: true })
    }

    const key = await resolveKey()
    if (!key) {
      return writeJson(res, 400, {
        ok: false,
        status: 400,
        error: `No Vultr API key found (looked for ${KEY_NAMES.join(', ')})`,
        checkedAt: Date.now(),
        cached: false,
      })
    }

    const result = await fetchAccount(key.value)
    // Usage is best-effort: only fetched when the credit read succeeded, and a
    // failure never fails the route — it just drops the usage line.
    const usage = result.ok ? await fetchUsage(key.value) : null
    const payload = {
      ...result,
      ...(usage ? { usage } : {}),
      keyName: key.name,
      keySource: key.source,
      checkedAt: Date.now(),
      cached: false,
    }
    if (result.ok) cache = { at: payload.checkedAt, payload }
    return writeJson(res, result.ok ? 200 : 502, payload)
  }

  // ---- Vultr API access: seed the llm-pi-ai provider route -----------------
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  /** Wait for llm-pi-ai's settings namespace to register; undefined on timeout. */
  const awaitLlmPiAi = async (settings) => {
    for (let attempt = 0; attempt < seedAttempts; attempt += 1) {
      let descriptors
      try {
        descriptors = settings?.describe?.() ?? []
      } catch {
        return undefined
      }
      const hit = descriptors.find((entry) => entry?.ns === 'llm-pi-ai')
      if (hit !== undefined) return hit
      await sleep(seedIntervalMs)
    }
    return undefined
  }

  /**
   * Write the vultr route into the llm-pi-ai user layer — once, only when no
   * route exists. Resolves when the attempt finishes (never rejects), so the
   * activation can float it safely and tests can await it.
   * @param settings - the settings service.
   * @returns {Promise<void>}
   */
  const seedVultrRoute = (settings) => {
    const logger = ctx.logger
    return (async () => {
      const descriptor = await awaitLlmPiAi(settings)
      if (descriptor === undefined) {
        logger?.warn?.('[vultr-credits] llm-pi-ai settings never registered; the Vultr route was not seeded')
        return
      }
      if (descriptor.value?.providers?.[ROUTE_KEY] !== undefined) {
        logger?.info?.('[vultr-credits] llm-pi-ai route \'vultr\' already configured; leaving it untouched')
        return
      }
      // The directory may own the key from the installed catalog or another
      // adapter's route; writing anyway would shadow it (clinepass's guard).
      let reserved = false
      try {
        const directory = service('llm')?.listConfigurableProviders?.()
        reserved = Array.isArray(directory) && directory.some((entry) => entry?.provider === ROUTE_KEY)
      } catch {
        /* no llm service reachable: seed without the collision guard */
      }
      if (reserved) {
        logger?.warn?.(
          '[vultr-credits] routeKey \'vultr\' is already a provider route in this deployment '
          + '(installed catalog or another plugin); refusing to seed over it.',
        )
        return
      }
      try {
        // The same write the Models page performs: a path merge into the
        // llm-pi-ai user layer, persisted in the profile's cordis.patch.yml.
        await settings.update('llm-pi-ai', { providers: { [ROUTE_KEY]: buildVultrRouteProfile() } })
        logger?.info?.(
          `[vultr-credits] seeded llm-pi-ai route '${ROUTE_KEY}' (`
          + '16 models, openai-completions at https://api.vultrinference.com/v1); '
          + 'enter the Serverless Inference API key on the Models page to use it',
        )
      } catch (error) {
        logger?.warn?.('[vultr-credits] could not seed the Vultr route:', error?.message ?? String(error))
      }
    })()
  }

  ctx.inject(['settings'], (sctx) => {
    const settings = sctx?.settings ?? (typeof sctx?.get === 'function' ? sctx.get('settings') : undefined)
    // No settings service in this composition: the credits box and its route
    // are unaffected — only the Models-page seed is skipped.
    if (settings && typeof settings.describe === 'function') void seedVultrRoute(settings)
  })

  ctx.inject(['webServer'], (webCtx) => {
    const webServer = webCtx?.webServer || (typeof webCtx?.get === 'function' ? webCtx.get('webServer') : undefined)
    if (!webServer || typeof webServer.register !== 'function') return
    webCtx.effect(
      () => webServer.register({ kind: 'exact', path: '/vultr-credits/status', handler }),
      'vultr-credits: status route',
    )
  })
}

/** Reset the read cache; used by the test harness, harmless in production. */
export function __resetCache() {
  cache = { at: 0, payload: null }
}

/** Shrink the seed's settings poll for tests; production keeps 30 × 1000 ms. */
export function __setSeedOptions(options = {}) {
  seedAttempts = options.attempts ?? 30
  seedIntervalMs = options.intervalMs ?? 1000
}
