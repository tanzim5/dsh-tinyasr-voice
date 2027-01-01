/** Local TinyASR speech-to-text provider and loopback streaming channel for DeepSeek Harness. */
import { isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'
import { ArtifactStore, MODEL_ORIGINS, PINNED_LANGUAGES, SUPPORTED_LANGUAGES, normalizeLanguage } from './src/downloads.js'
import { TinyASRWorker } from './src/recognizer.js'

export const name = 'tinyasr-voice'
export const inject = ['speechToText']

const MAX_JSON_BYTES = 64 * 1024
const MAX_PUSH_BYTES = 1024 * 1024

export const Config = z.object({
  providerId: z.string().default('tinyasr-local'),
  dataRoot: z.string().required(),
  language: z.string().default('en'),
  pinnedLanguages: z.array(z.string()).default([...PINNED_LANGUAGES]),
  autoLanguages: z.array(z.string()).default([...PINNED_LANGUAGES]),
  autoDetect: z.boolean().default(true),
  modelOrigins: z.array(z.string()).default([...MODEL_ORIGINS]),
  prepareTimeoutMs: z.natural().min(1).default(15 * 60_000),
  inferenceTimeoutMs: z.natural().min(1).default(180_000),
  idleTimeoutMs: z.natural().min(0).default(15_000),
  maxPending: z.natural().min(1).default(4),
  segmentPauseMs: z.natural().min(250).max(60_000).default(1500),
  autoFinishSeconds: z.natural().min(0).max(120).default(6),
  recordingIndicator: z.union(['waveform', 'dot', 'off']).default('waveform'),
})

function normalizeAutoFinishSeconds(value) {
  const seconds = Number(value)
  if (!Number.isFinite(seconds)) return 10
  if (seconds <= 0) return 0
  return Math.max(2, Math.min(120, Math.round(seconds)))
}

function configValue(value) {
  return value && (typeof value === 'object' || typeof value === 'function') && typeof value.get === 'function'
    ? value.get()
    : value
}

function normalizeAutoLanguages(value, fallback = PINNED_LANGUAGES) {
  if (!Array.isArray(value)) return [...fallback]
  const languages = [...new Set(value)].filter((code) => typeof code === 'string' && SUPPORTED_LANGUAGES.includes(code))
  return languages.length > 0 ? languages : [...fallback]
}

function normalizeRecordingIndicator(value, fallback = 'waveform') {
  return value === 'waveform' || value === 'dot' || value === 'off' ? value : fallback
}

function createPreferenceStore(ctx, config) {
  let unitPromise
  let writeChain = Promise.resolve()
  async function openUnit() {
    if (!unitPromise) {
      const pending = (async () => {
        const storage = ctx.get('storage')
        if (!storage) throw new Error('DSH storage is unavailable')
        const names = storage.backend.names()
        const name = names.includes('json') ? 'json' : names.find((candidate) => storage.backend.get(candidate).kv)
        const backend = name ? storage.backend.get(name) : undefined
        if (!backend?.kv) throw new Error('No DSH key-value storage backend is available')
        return await backend.kv.open({
          name: 'tinyasr_voice',
          version: 1,
          tables: ['preferences'],
          hasGlobal: false,
          layout: 'single',
        })
      })()
      unitPromise = pending
      pending.catch(() => {
        if (unitPromise === pending) unitPromise = undefined
      })
    }
    return await unitPromise
  }
  async function read() {
    const unit = await openUnit()
    const snapshot = await unit.loadAll()
    const stored = snapshot.tables.preferences?.settings
    return {
      autoFinishSeconds: normalizeAutoFinishSeconds(stored?.autoFinishSeconds ?? config.autoFinishSeconds),
      autoLanguages: normalizeAutoLanguages(stored?.autoLanguages ?? config.autoLanguages, config.pinnedLanguages),
      recordingIndicator: normalizeRecordingIndicator(stored?.recordingIndicator ?? config.recordingIndicator),
    }
  }
  async function write(patch) {
    const pending = writeChain.then(async () => {
      const current = await read()
      const next = {
        autoFinishSeconds: patch.autoFinishSeconds ?? current.autoFinishSeconds,
        autoLanguages: patch.autoLanguages ?? current.autoLanguages,
        recordingIndicator: patch.recordingIndicator ?? current.recordingIndicator,
      }
      const unit = await openUnit()
      await unit.putRecord('preferences', 'settings', next)
      return next
    })
    writeChain = pending.catch(() => {})
    return await pending
  }
  async function dispose() {
    if (!unitPromise) return
    try {
      const unit = await unitPromise
      await unit.close()
    } catch {
      // A storage unit that never opened has nothing to release.
    }
  }
  return { read, write, dispose }
}

function resolveConfig(raw) {
  if (typeof raw.dataRoot !== 'string' || raw.dataRoot.length === 0 || !isAbsolute(raw.dataRoot)) {
    throw new Error('TinyASR dataRoot must be an absolute directory path')
  }
  const origins = configValue(raw.modelOrigins) ?? MODEL_ORIGINS
  if (!Array.isArray(origins) || origins.length === 0) throw new Error('TinyASR modelOrigins must list at least one origin')
  for (const origin of origins) new URL(origin)
  const pinnedSource = configValue(raw.pinnedLanguages)
  const pinned = Array.isArray(pinnedSource) && pinnedSource.length > 0 ? pinnedSource : PINNED_LANGUAGES
  for (const language of pinned) {
    if (!SUPPORTED_LANGUAGES.includes(language)) throw new Error(`TinyASR pinnedLanguages contains an unsupported language: ${language}`)
  }
  const pinnedList = [...new Set(pinned)]
  const resolved = {
    providerId: typeof raw.providerId === 'string' && raw.providerId.length > 0 ? raw.providerId : 'tinyasr-local',
    dataRoot: raw.dataRoot,
    language: normalizeLanguage(raw.language, 'en'),
    pinnedLanguages: pinnedList,
    autoDetect: raw.autoDetect !== false,
    modelOrigins: origins,
    prepareTimeoutMs: raw.prepareTimeoutMs ?? 15 * 60_000,
    inferenceTimeoutMs: raw.inferenceTimeoutMs ?? 180_000,
    idleTimeoutMs: raw.idleTimeoutMs ?? 15_000,
    maxPending: raw.maxPending ?? 4,
    segmentPauseMs: raw.segmentPauseMs ?? 1500,
    autoFinishSeconds: normalizeAutoFinishSeconds(raw.autoFinishSeconds ?? 6),
    autoLanguages: normalizeAutoLanguages(raw.autoLanguages, pinnedList),
    recordingIndicator: normalizeRecordingIndicator(raw.recordingIndicator ?? 'waveform'),
    wasmPath: fileURLToPath(new URL('./vendor/tinyasr/tinyasr.wasm', import.meta.url)),
    relaxedWasmPath: fileURLToPath(new URL('./vendor/tinyasr/tinyasr-relaxed.wasm', import.meta.url)),
  }
  return resolved
}

function sendJson(response, status, value) {
  if (response.headersSent) return
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(value))
}

function httpError(status, message) {
  const error = new Error(message)
  error.statusCode = status
  return error
}

async function readBody(request, limit) {
  const chunks = []
  let total = 0
  for await (const chunk of request) {
    total += chunk.length
    if (total > limit) throw httpError(413, 'Request body is too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(request) {
  const body = await readBody(request, MAX_JSON_BYTES)
  if (body.length === 0) return {}
  try {
    return JSON.parse(body.toString('utf8'))
  } catch {
    throw httpError(400, 'Request body must be valid JSON')
  }
}

function streamId(request) {
  return new URL(request.url ?? '/', 'http://localhost').searchParams.get('id') ?? ''
}

function handleRouteError(response, error) {
  const message = error instanceof Error ? error.message : String(error)
  let status = error && typeof error === 'object' && Number.isInteger(error.statusCode) ? error.statusCode : 400
  if (status === 400 && /already active|is busy|not active|not ready/.test(message)) status = 409
  sendJson(response, status, { error: message })
}

function registerStreaming(ctx, worker, config, preferences) {
  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/tinyasr-voice/preferences',
      handler: async (request, response, peer) => {
        try {
          if (!peer) throw httpError(401, 'Authentication required')
          if (request.method === 'GET') {
            let current
            try {
              current = await preferences.read()
            } catch (error) {
              throw httpError(500, `Could not load TinyASR settings: ${error instanceof Error ? error.message : String(error)}`)
            }
            sendJson(response, 200, current)
            return
          }
          if (request.method !== 'POST') throw httpError(405, 'Method not allowed')
          const body = await readJson(request)
          const patch = {}
          if (body.autoFinishSeconds !== undefined) {
            const seconds = body.autoFinishSeconds
            if (!Number.isInteger(seconds) || !(seconds === 0 || (seconds >= 2 && seconds <= 120))) {
              throw httpError(400, 'TinyASR autoFinishSeconds must be 0 or an integer from 2 to 120')
            }
            patch.autoFinishSeconds = seconds
          }
          if (body.autoLanguages !== undefined) {
            if (!Array.isArray(body.autoLanguages)) throw httpError(400, 'TinyASR autoLanguages must be an array')
            const languages = [...new Set(body.autoLanguages)]
            if (languages.length === 0) throw httpError(400, 'TinyASR autoLanguages must contain at least one language')
            for (const language of languages) {
              if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.includes(language)) {
                throw httpError(400, `TinyASR autoLanguages contains an unsupported language: ${String(language)}`)
              }
            }
            patch.autoLanguages = languages
          }
          if (body.recordingIndicator !== undefined) {
            if (body.recordingIndicator !== 'waveform' && body.recordingIndicator !== 'dot' && body.recordingIndicator !== 'off') {
              throw httpError(400, 'TinyASR recordingIndicator must be waveform, dot, or off')
            }
            patch.recordingIndicator = body.recordingIndicator
          }
          if (Object.keys(patch).length === 0) throw httpError(400, 'No TinyASR preferences were supplied')
          let saved
          try {
            saved = await preferences.write(patch)
          } catch (error) {
            throw httpError(500, `Could not save TinyASR settings: ${error instanceof Error ? error.message : String(error)}`)
          }
          sendJson(response, 200, saved)
        } catch (error) {
          handleRouteError(response, error)
        }
      },
    }))

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/tinyasr-voice/stream/start',
      handler: async (request, response, peer) => {
        try {
          if (request.method !== 'POST') throw httpError(405, 'Method not allowed')
          if (!peer) throw httpError(401, 'Authentication required')
          const body = await readJson(request)
          sendJson(response, 200, await worker.streamStart({
            owner: peer.id,
            languages: body.languages,
          }))
        } catch (error) {
          handleRouteError(response, error)
        }
      },
    }))

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/tinyasr-voice/stream/push',
      handler: async (request, response, peer) => {
        try {
          if (request.method !== 'POST') throw httpError(405, 'Method not allowed')
          if (!peer) throw httpError(401, 'Authentication required')
          const id = streamId(request)
          const current = worker.stream
          if (!current || current.id !== id) throw httpError(409, 'TinyASR streaming session is not active')
          if (current.owner !== peer.id) throw httpError(403, 'This TinyASR streaming session belongs to another peer')
          const body = await readBody(request, MAX_PUSH_BYTES)
          if (body.length === 0 || body.length % 4 !== 0) throw httpError(400, 'Audio chunk must contain float32 PCM samples')
          const samples = new Float32Array(body.length / 4)
          for (let index = 0; index < samples.length; index++) samples[index] = body.readFloatLE(index * 4)
          sendJson(response, 200, await worker.streamPush(id, samples))
        } catch (error) {
          handleRouteError(response, error)
        }
      },
    }))

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/tinyasr-voice/stream/finish',
      handler: async (request, response, peer) => {
        try {
          if (request.method !== 'POST') throw httpError(405, 'Method not allowed')
          if (!peer) throw httpError(401, 'Authentication required')
          const id = streamId(request)
          const current = worker.stream
          if (!current || current.id !== id) throw httpError(409, 'TinyASR streaming session is not active')
          if (current.owner !== peer.id) throw httpError(403, 'This TinyASR streaming session belongs to another peer')
          sendJson(response, 200, await worker.streamFinish(id))
        } catch (error) {
          handleRouteError(response, error)
        }
      },
    }))

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/tinyasr-voice/stream/cancel',
      handler: async (request, response, peer) => {
        try {
          if (request.method !== 'POST') throw httpError(405, 'Method not allowed')
          if (!peer) throw httpError(401, 'Authentication required')
          const id = streamId(request)
          const current = worker.stream
          if (current && current.id === id) {
            if (current.owner !== peer.id) throw httpError(403, 'This TinyASR streaming session belongs to another peer')
            await worker.streamCancel(id)
          }
          sendJson(response, 200, { ok: true })
        } catch (error) {
          handleRouteError(response, error)
        }
      },
    }))
  })
}

/**
 * Register the local recognizer and start a non-downloading cache inspection.
 * @param ctx Host registry and speech settings.
 * @param rawConfig Bundle row configuration.
 */
export function apply(ctx, rawConfig = {}) {
  const config = resolveConfig(rawConfig)
  const preferences = createPreferenceStore(ctx, config)
  const store = new ArtifactStore(config.dataRoot, {
    origins: config.modelOrigins,
    pinnedLanguages: config.pinnedLanguages,
  })
  const worker = new TinyASRWorker(ctx, config, store)
  const downloadSources = [...new Set(config.modelOrigins.map((origin) => new URL(origin).origin))]
  ctx.effect(() => {
    const unregister = ctx.speechToText.register({
      info: {
        id: config.providerId,
        name: 'TinyASR (local INT4)',
        location: 'host-local',
        languages: ['auto', ...SUPPORTED_LANGUAGES],
        downloadSources,
        setupEstimate: {
          recommendedDiskBytes: 300 * 1024 * 1024,
          expectedMemoryBytes: 180 * 1024 * 1024,
          minimumMinutes: 1,
          maximumMinutes: 5,
        },
      },
      preparation: worker,
      transcribe: async (input, signal) => await worker.transcribe(input, signal),
    })
    worker.inspect()
    return async () => {
      const removing = unregister()
      await worker.dispose()
      await preferences.dispose()
      await removing
    }
  })
  registerStreaming(ctx, worker, config, preferences)
}
