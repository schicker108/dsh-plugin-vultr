/**
 * In-repo proof for the Vultr API-access seed payload (route.js).
 * Self-contained: imports only route.js, no harness, no network.
 *
 * Run: node --test tests/route.test.js
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { ROUTE_KEY, VULTR_ROUTE, buildVultrRouteProfile } from '../route.js'

test('route key and endpoint facts', () => {
  assert.equal(ROUTE_KEY, 'vultr')
  assert.equal(VULTR_ROUTE.baseURL, 'https://api.vultrinference.com/v1')
  assert.equal(VULTR_ROUTE.api, 'openai-completions')
  assert.equal(VULTR_ROUTE.apiKeyEnv, 'VULTR_API_KEY')
  assert.equal(VULTR_ROUTE.displayName, 'Vultr Cloud Inference')
})

test('compat disables the parameters the endpoint rejects', () => {
  assert.equal(VULTR_ROUTE.compat.supportsDeveloperRole, false)
  assert.equal(VULTR_ROUTE.compat.supportsReasoningEffort, false)
})

test('all 16 verified chat models with unique ids', () => {
  assert.equal(VULTR_ROUTE.models.length, 16)
  const ids = VULTR_ROUTE.models.map((model) => model.id)
  assert.equal(new Set(ids).size, ids.length, 'duplicate model ids')
  for (const id of ['mimo-v2.6-flash', 'mimo-v2.6-pro', 'qwen3.8-flash-next', 'qwen3.8-flash-next:free', 'glm-5.3', 'raon-1-mini']) {
    assert.ok(ids.includes(id), `missing ${id}`)
  }
})

test('every model carries a price-bearing description and text+image input', () => {
  for (const model of VULTR_ROUTE.models) {
    assert.match(String(model.description), /per 1M tokens|Free tier/, model.id)
    assert.deepEqual(model.input, ['text', 'image'], model.id)
    assert.ok(Number.isFinite(model.contextWindow) && model.contextWindow > 0, model.id)
    assert.ok(Number.isFinite(model.maxTokens) && model.maxTokens > 0, model.id)
    assert.ok(typeof model.name === 'string' && model.name.length > 0, model.id)
  }
})

test('buildVultrRouteProfile deep-clones: mutations never reach the table', () => {
  const profile = buildVultrRouteProfile()
  profile.models[0].input.push('audio')
  profile.compat.supportsDeveloperRole = true
  profile.models[1].id = 'hacked'
  assert.deepEqual(VULTR_ROUTE.models[0].input, ['text', 'image'])
  assert.equal(VULTR_ROUTE.compat.supportsDeveloperRole, false)
  assert.notEqual(VULTR_ROUTE.models[1].id, 'hacked')
  // And the fresh build still matches the table exactly.
  assert.deepEqual(buildVultrRouteProfile(), VULTR_ROUTE)
})
