/**
 * Client half of @local/vultr-credits.
 *
 * Renders a "Vultr Credits" box in the sidebar footer. `sidebar.footer.action`
 * is a list slot sorted ascending by `order`; the Cline Credits box registers at
 * order 10 and the ClineBot quota box at order 20, so order 15 puts this box
 * between them (the quota box already flips the container to a column through
 * its own `:has()` rule, so the order really is vertical here).
 *
 * The figures come from this bundle's own host route (`/vultr-credits/status`),
 * which reads `GET https://api.vultr.com/v2/account` — see index.js for the
 * sign convention behind `available = -balance`.
 */
window.__ModuleLoader__.load({
  id: '@local/vultr-credits',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const ENDPOINT = '/vultr-credits/status'
    const DASHBOARD = 'https://my.vultr.com/billing/'
    const REFRESH_MS = 5 * 60 * 1000

    // Self-contained stylesheet: only our own `.vlc-` classes plus ONE scoped
    // layout rule. `sidebar.footer.action` renders into `.footerActions`, a flex
    // ROW; with several registrants the cards would split the width. DSH wraps
    // slot content in a `display:contents` div carrying `data-slot`, so the rule
    // below reaches the real flex container (and only it — nothing else has
    // that child). The same rule ships in the Cline Credits box; two identical
    // declarations are harmless.
    const CSS = `
div:has(> [data-slot="sidebar.footer.action"]){flex-direction:column;align-items:stretch}
.vlc-foot{box-sizing:border-box;flex:none;width:100%;min-width:0;display:flex;flex-direction:column;gap:2px;margin:0 0 4px;padding:8px;border:.5px solid transparent;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;text-align:left;cursor:pointer;appearance:none}
.vlc-foot:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l3)}
.vlc-foot:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}
.vlc-row{display:flex;align-items:center;gap:8px;min-width:0}
.vlc-dot{flex:none;width:7px;height:7px;border-radius:50%}
.vlc-name{flex:1 1 auto;min-width:0;overflow:hidden;color:var(--dsw-alias-label-primary);font-size:13px;line-height:19px;white-space:nowrap;text-overflow:ellipsis}
.vlc-value{flex:none;font-size:13px;line-height:19px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.vlc-sub{overflow:hidden;font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;text-overflow:ellipsis}
.vlc-usage{overflow:hidden;font-size:11px;line-height:15px;color:var(--dsw-alias-label-quaternary,var(--dsw-alias-label-tertiary));white-space:nowrap;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.vlc-rail{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:700;cursor:pointer;appearance:none}
.vlc-rail:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.vlc-rail:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}
`
    const STYLE_TAG = '@local/vultr-credits/footer.css'
    if (typeof document !== 'undefined' && document.querySelector(`style[data-plugin-css="${STYLE_TAG}"]`) === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = '@local/vultr-credits'
      tag.dataset.pluginCss = STYLE_TAG
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    const TONE = {
      success: 'var(--dsw-alias-state-success-primary, #3fb950)',
      warning: 'var(--dsw-alias-state-warning-primary, #d29922)',
      danger: 'var(--dsw-alias-state-error-primary, #f85149)',
      muted: 'var(--dsw-alias-label-tertiary, #8b949e)',
    }

    /** One read per mount window, refreshed while the sidebar stays open. */
    function useCredits() {
      const [state, setState] = React.useState({ phase: 'loading' })
      React.useEffect(() => {
        let alive = true
        const load = () => {
          fetch(ENDPOINT, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
            .then((response) => response.json())
            .then((body) => {
              if (alive) setState({ phase: 'done', body })
            })
            .catch((error) => {
              if (alive) setState({ phase: 'failed', error: String(error?.message || error) })
            })
        }
        load()
        const timer = window.setInterval(load, REFRESH_MS)
        const reload = () => load()
        window.addEventListener('focus', reload)
        return () => {
          alive = false
          window.clearInterval(timer)
          window.removeEventListener('focus', reload)
        }
      }, [])
      return state
    }

    /** 8005446 -> "8M", 66685 -> "66.7K" — the console's own short form. */
    const compact = (n) => {
      const v = Number(n) || 0
      if (v >= 1e6) return `${trim(v / 1e6)}M`
      if (v >= 1e3) return `${trim(v / 1e3)}K`
      return String(Math.round(v))
    }
    const trim = (x) => (Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : x.toFixed(1))

    /** Collapse the route payload into what the box shows. */
    function describe(state) {
      if (state.phase === 'loading') {
        return { tone: 'muted', value: '···', sub: 'checking credit', title: 'Reading the Vultr credit balance…' }
      }
      if (state.phase === 'failed') {
        return { tone: 'muted', value: '—', sub: 'unavailable', title: `Credit status unavailable: ${state.error}` }
      }
      const body = state.body
      if (!body || body.ok !== true) {
        const status = body?.status
        const ipBlocked = /Unauthorized IP address/i.test(String(body?.error || ''))
        const sub = status === 401 ? (ipBlocked ? 'key IP-restricted ↗' : 'API key rejected ↗')
          : status === 403 ? 'key not allowed ↗'
            : status === 400 ? 'no API key ↗'
              : 'credit check failed'
        const lines = [String(body?.error || 'unknown error')]
        if (body?.hint) lines.push(String(body.hint))
        else if (status === 400) lines.push('Store the key as VULTR_API_KEY in the DSH credentials.')
        return { tone: status === 401 || status === 403 ? 'danger' : 'warning', value: '—', sub, title: lines.join('\n') }
      }
      const lines = [String(body.note || 'Vultr credit read.')]
      // Dashboard arithmetic: Account Balance − Charges This Month = Remaining
      // Credit. The box value is the END figure; the calculation lives here.
      const remaining = typeof body.remaining === 'number'
        ? body.remaining
        : Math.max(0, (body.available ?? 0) - (body.pendingCharges ?? 0))
      const remainingText = body.remainingText ?? `$${remaining.toFixed(2)}`
      const balanceLine = body.available > 0 ? body.availableText : body.balanceText
      lines.push(`Account balance: ${balanceLine} · charges this month: ${body.pendingText}`)
      lines.push(`Remaining credit: ${remainingText} (= account balance − charges this month)`)
      if (typeof body.projected === 'number' && body.projected < 0) {
        lines.push(`Charges exceed the remaining credit by $${Math.abs(body.projected).toFixed(2)}.`)
      }
      if (body.available > 0) lines.push(`Exact remaining credit: ${remaining.toFixed(2)} USD`)
      if (body.lastPaymentDate) {
        lines.push(`Last payment: ${typeof body.lastPaymentAmount === 'number' ? `$${Math.abs(body.lastPaymentAmount).toFixed(2)}` : ''} on ${body.lastPaymentDate}`)
      }
      // "Click to open" is appended by CreditBox's title so the rail and wide
      // variants share it — do not push it here as well.

      // Serverless usage: a second line under the credit row. Best-effort — the
      // host omits `usage` entirely when the read failed or there is none.
      let usage = null
      const u = body.usage
      if (u && u.ok === true && u.present === true) {
        usage = `${compact(u.inputTokens)} in · ${compact(u.outputTokens)} out · ${u.costText}`
        lines.push(u.note)
        if (typeof u.costCentsExact === 'number' && Math.abs(u.costCentsExact - u.costUsd * 100) > 0.005) {
          lines.push(`Exact usage so far: ${u.costCentsExact}¢ (console rounds up to ${u.costText}).`)
        }
      } else if (u && u.ok === true && u.note) {
        lines.push(u.note)
      } else if (u && u.ok === false && u.error) {
        lines.push(`Usage unavailable: ${u.error}`)
      }

      if (body.available > 0) {
        if (remaining <= 0) {
          // This month's charges already use up the credit: the dashboard would
          // print $0.00 here too — say so instead of showing the balance.
          return {
            tone: 'warning',
            value: remainingText,
            sub: 'charges use up the balance ↗',
            usage,
            title: lines.join('\n'),
          }
        }
        const sub = body.pendingCharges > 0
          ? `remaining credit · ${body.pendingText} charges this month ↗`
          : 'remaining credit ↗'
        return { tone: 'success', value: remainingText, sub, usage, title: lines.join('\n') }
      }
      if (body.owed > 0) {
        return { tone: 'danger', value: body.owedText, sub: 'payment due ↗', usage, title: lines.join('\n') }
      }
      return { tone: 'warning', value: '$0.00', sub: 'no credit balance ↗', usage, title: lines.join('\n') }
    }

    const openDashboard = () => {
      window.open(DASHBOARD, '_blank', 'noopener,noreferrer')
    }

    function CreditBox({ wide }) {
      const state = useCredits()
      const view = describe(state)
      const color = TONE[view.tone] || TONE.muted
      const title = `Vultr Credits — ${view.value}\n${view.title}\nClick to open ${DASHBOARD}`

      if (wide === false) {
        // 56px rail: the same 28px footprint the quota ring occupies.
        return h(
          'button',
          { type: 'button', className: 'vlc-rail', onClick: openDashboard, title, 'aria-label': `Vultr Credits ${view.value}` },
          h('span', { style: { color } }, '$'),
        )
      }

      return h(
        'button',
        { type: 'button', className: 'vlc-foot', onClick: openDashboard, title },
        h(
          'div',
          { className: 'vlc-row' },
          h('span', { className: 'vlc-dot', style: { background: color } }),
          h('span', { className: 'vlc-name' }, 'Vultr Credits'),
          h('span', { className: 'vlc-value', style: { color } }, view.value),
        ),
        h('div', { className: 'vlc-sub' }, view.sub),
        view.usage ? h('div', { className: 'vlc-usage' }, view.usage) : null,
      )
    }

    return {
      name: '@local/vultr-credits',
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register(
            {
              name: 'sidebar.footer.action',
              id: 'vultr-credits',
              order: 15,
            },
            CreditBox,
          ),
        )
      },
    }
  },
})
