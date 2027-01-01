/** Host-level persistence tests for TinyASR preferences using a fake DSH storage backend. */
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { apply } from '../index.js'
import { SUPPORTED_LANGUAGES } from '../src/downloads.js'

const here = dirname(fileURLToPath(import.meta.url))
const dataRoot = join(here, '..', '.cache')

function makeStorage() {
  const units = new Map()
  const media = new Map()
  return {
    backend: {
      names: () => ['json'],
      get(name) {
        if (name !== 'json') return undefined
        return {
          kv: {
            async open(descriptor) {
              assert.equal(descriptor.name, 'tinyasr_voice')
              assert.equal(descriptor.version, 1)
              assert.deepEqual([...descriptor.tables], ['preferences'])
              assert.equal(descriptor.hasGlobal, false)
              assert.equal(descriptor.layout, 'single')
              if (units.has(descriptor.name)) throw new Error(`storage unit '${descriptor.name}' is already open`)
              if (!media.has(descriptor.name)) {
                media.set(descriptor.name, { tables: { preferences: {} }, version: descriptor.version })
              }
              const records = media.get(descriptor.name).tables
              let closed = false
              units.set(descriptor.name, records)
              return {
                async loadAll() {
                  if (closed) throw new Error('storage unit is closed')
                  return { tables: JSON.parse(JSON.stringify(records)), global: null }
                },
                async putRecord(table, key, value) {
                  if (closed) throw new Error('storage unit is closed')
                  records[table][key] = JSON.parse(JSON.stringify(value))
                },
                async close() {
                  if (closed) return
                  closed = true
                  units.delete(descriptor.name)
                },
              }
            },
          },
        }
      },
    },
  }
}

async function createApp(storage) {
  const routes = new Map()
  const disposers = []
  const speechToText = {
    register() { return () => undefined },
    snapshot() { return { selection: { language: 'auto' } } },
  }
  const effect = (callback) => {
    const dispose = callback()
    if (typeof dispose === 'function') disposers.push(dispose)
    return dispose
  }
  const ctx = {
    effect,
    inject(_deps, callback) {
      callback({
        webServer: {
          register(route) {
            routes.set(route.path, route)
            return () => routes.delete(route.path)
          },
        },
        effect,
      })
    },
    speechToText,
    get(name) {
      if (name === 'speechToText') return speechToText
      if (name === 'storage') return storage
      return undefined
    },
  }
  apply(ctx, {
    providerId: 'tinyasr-local',
    dataRoot,
    language: 'en',
    pinnedLanguages: ['en', 'bn'],
    autoLanguages: ['en', 'bn'],
    autoDetect: true,
    modelOrigins: ['https://huggingface.co', 'https://hf-mirror.com'],
    prepareTimeoutMs: 900000,
    inferenceTimeoutMs: 180000,
    idleTimeoutMs: 15000,
    maxPending: 4,
    segmentPauseMs: 1500,
    autoFinishSeconds: 6,
    recordingIndicator: 'waveform',
  })
  async function call(path, method = 'GET', body, peer = { id: 'test-peer' }) {
    const route = routes.get(path)
    assert(route, `route missing: ${path}`)
    const payload = body === undefined ? undefined : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))
    const request = {
      method,
      url: path,
      async *[Symbol.asyncIterator]() {
        if (payload) yield payload
      },
    }
    const response = {
      headersSent: false,
      statusCode: 0,
      headers: {},
      body: '',
      writeHead(status, headers) {
        this.statusCode = status
        this.headers = headers
        this.headersSent = true
      },
      end(chunk) {
        this.body += chunk ?? ''
      },
    }
    await route.handler(request, response, peer)
    return { status: response.statusCode, body: response.body ? JSON.parse(response.body) : undefined, headers: response.headers }
  }
  async function dispose() {
    for (const dispose of disposers.reverse()) await dispose()
    disposers.length = 0
  }
  return { call, dispose, routes }
}

const storage = makeStorage()
let app = await createApp(storage)

// Defaults come from the DSH bundle config, not from browser storage.
let result = await app.call('/tinyasr-voice/preferences')
assert.equal(result.status, 200)
assert.deepEqual(result.body, { autoFinishSeconds: 6, autoLanguages: ['en', 'bn'], recordingIndicator: 'waveform' })
assert.equal(result.headers['cache-control'], 'no-store')
console.log('DEFAULTS:', JSON.stringify(result.body))

// A timeout-only patch preserves languages and returns the durable state.
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 5 })
assert.equal(result.status, 200)
assert.deepEqual(result.body, { autoFinishSeconds: 5, autoLanguages: ['en', 'bn'], recordingIndicator: 'waveform' })
result = await app.call('/tinyasr-voice/preferences')
assert.deepEqual(result.body, { autoFinishSeconds: 5, autoLanguages: ['en', 'bn'], recordingIndicator: 'waveform' })

// Off is valid.
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 0 })
assert.equal(result.status, 200)
assert.equal(result.body.autoFinishSeconds, 0)
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 10 })
assert.equal(result.body.autoFinishSeconds, 10)

// More than the removed eight-pack cap is accepted and deduplicated.
const twelve = SUPPORTED_LANGUAGES.slice(0, 12)
assert(twelve.length === 12, 'catalog must have at least twelve languages for this test')
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoLanguages: [...twelve, 'en'] })
assert.equal(result.status, 200)
assert.deepEqual(result.body.autoLanguages, twelve)
result = await app.call('/tinyasr-voice/preferences')
assert.deepEqual(result.body.autoLanguages, twelve)
console.log('UNLIMITED:', JSON.stringify({ languages: result.body.autoLanguages.length, accepted: true }))

// The recording indicator is optional: waveform (default), pulse dot, or hidden.
result = await app.call('/tinyasr-voice/preferences', 'POST', { recordingIndicator: 'dot' })
assert.equal(result.status, 200)
assert.equal(result.body.recordingIndicator, 'dot')
assert.deepEqual(result.body.autoLanguages, twelve)
result = await app.call('/tinyasr-voice/preferences')
assert.equal(result.body.recordingIndicator, 'dot')
console.log('INDICATOR:', JSON.stringify({ saved: result.body.recordingIndicator }))

// Invalid values are rejected without changing saved state.
for (const [patch, reason] of [
  [{ autoFinishSeconds: 1 }, 'below minimum'],
  [{ autoFinishSeconds: 121 }, 'above maximum'],
  [{ autoFinishSeconds: 2.5 }, 'non-integer'],
  [{ autoFinishSeconds: '5' }, 'string'],
  [{ autoLanguages: [] }, 'empty list'],
  [{ autoLanguages: ['en', 'xx'] }, 'unsupported language'],
  [{ autoLanguages: 'en' }, 'non-array'],
  [{ recordingIndicator: 'bars' }, 'unsupported indicator'],
  [{ recordingIndicator: true }, 'non-string indicator'],
  [{}, 'empty patch'],
]) {
  result = await app.call('/tinyasr-voice/preferences', 'POST', patch)
  assert.equal(result.status, 400, `${reason} should be 400: ${JSON.stringify(result.body)}`)
  assert.match(result.body.error, /TinyASR|No TinyASR/)
}
result = await app.call('/tinyasr-voice/preferences', 'POST', '{not json')
assert.equal(result.status, 400)
result = await app.call('/tinyasr-voice/preferences', 'DELETE')
assert.equal(result.status, 405)
result = await app.call('/tinyasr-voice/preferences')
assert.deepEqual(result.body, { autoFinishSeconds: 10, autoLanguages: twelve, recordingIndicator: 'dot' })

// Both preference routes require an authenticated peer.
result = await app.call('/tinyasr-voice/preferences', 'GET', undefined, null)
assert.equal(result.status, 401)
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 8 }, null)
assert.equal(result.status, 401)

// Concurrent saves serialize their read-modify-write, so neither patch is lost.
const [first, second, third] = await Promise.all([
  app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 7 }),
  app.call('/tinyasr-voice/preferences', 'POST', { autoLanguages: ['en', 'hi', 'bn'] }),
  app.call('/tinyasr-voice/preferences', 'POST', { recordingIndicator: 'off' }),
])
assert.equal(first.status, 200)
assert.equal(second.status, 200)
assert.equal(third.status, 200)
result = await app.call('/tinyasr-voice/preferences')
assert.deepEqual(result.body, { autoFinishSeconds: 7, autoLanguages: ['en', 'hi', 'bn'], recordingIndicator: 'off' })
console.log('CONCURRENT:', JSON.stringify(result.body))

// Disposing the plugin closes the storage unit; a fresh plugin instance reads the saved values.
const saved = result.body
await app.dispose()
app = await createApp(storage)
result = await app.call('/tinyasr-voice/preferences')
assert.deepEqual(result.body, saved)
console.log('RELOAD:', JSON.stringify(result.body))

// A missing storage backend is a server error, not a validation error.
await app.dispose()
app = await createApp(undefined)
result = await app.call('/tinyasr-voice/preferences')
assert.equal(result.status, 500)
assert.match(result.body.error, /Could not load TinyASR settings: DSH storage is unavailable/)
result = await app.call('/tinyasr-voice/preferences', 'POST', { autoFinishSeconds: 6 })
assert.equal(result.status, 500)
assert.match(result.body.error, /Could not save TinyASR settings: DSH storage is unavailable/)
console.log('STORAGE UNAVAILABLE:', '500 on read and write')
await app.dispose()

// A backend with no key-value facet is also reported explicitly.
app = await createApp({ backend: { names: () => [], get: () => undefined } })
result = await app.call('/tinyasr-voice/preferences')
assert.equal(result.status, 500)
assert.match(result.body.error, /No DSH key-value storage backend is available/)
await app.dispose()

console.log('PREFERENCE STORE OK')
