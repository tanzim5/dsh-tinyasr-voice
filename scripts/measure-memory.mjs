// Developer probe: process memory and WASM heap at idle and while streaming.
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ArtifactStore } from '../src/downloads.js'
import { TinyASRWorker } from '../src/recognizer.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cache = join(root, '.cache')
const dataRoot = join(cache, 'memory-root')
rmSync(dataRoot, { recursive: true, force: true })
mkdirSync(join(dataRoot, 'models'), { recursive: true })
for (const [from, to] of [
  ['silero_vad.onnx.gz', 'silero_vad.onnx.gz'],
  ['tinypar.tpar.gz', 'tinypar.tpar.gz'],
  ['tinylid.bin.gz', 'tinylid.bin.gz'],
  ['en-ru-uk.tzf.gz', join('models', 'en-ru-uk.tzf.gz')],
  ['bn-dedicated.tzf.gz', join('models', 'bn.tzf.gz')],
]) copyFileSync(join(cache, from), join(dataRoot, to))

const mib = (bytes) => Number((bytes / 1024 / 1024).toFixed(1))
function memory(stage, extra = {}) {
  const info = process.memoryUsage()
  console.log(stage, JSON.stringify({
    rssMiB: mib(info.rss),
    heapUsedMiB: mib(info.heapUsed),
    externalMiB: mib(info.external),
    arrayBuffersMiB: mib(info.arrayBuffers),
    ...extra,
  }))
}

function samples(path) {
  const bytes = readFileSync(path)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const result = new Float32Array((bytes.length - 44) / 2)
  for (let i = 0; i < result.length; i++) result[i] = view.getInt16(44 + i * 2, true) / 32768
  return result
}
function concatSamples(...parts) {
  const result = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}
async function waitFor(predicate, timeout = 60_000) {
  const deadline = Date.now() + timeout
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('timed out waiting for TinyASR state')
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
async function runStream(worker, audio) {
  const session = await worker.streamStart({ owner: 'probe', maxDurationSeconds: 120 })
  for (let offset = 0; offset < audio.length; offset += 3200) {
    await worker.streamPush(session.id, audio.subarray(offset, Math.min(offset + 3200, audio.length)))
  }
  const result = await worker.streamFinish(session.id)
  return result
}

const services = { speechToText: { snapshot: () => ({ selection: { language: 'auto', providerId: 'tinyasr-local' } }) } }
const config = {
  dataRoot,
  language: 'en',
  pinnedLanguages: ['en', 'bn'],
  autoDetect: true,
  modelOrigins: ['https://huggingface.co'],
  prepareTimeoutMs: 120_000,
  inferenceTimeoutMs: 60_000,
  idleTimeoutMs: 1000,
  maxPending: 4,
  maxStreamSeconds: 120,
  segmentPauseMs: 1500,
  wasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr.wasm'),
  relaxedWasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr-relaxed.wasm'),
}
const store = new ArtifactStore(dataRoot, { origins: config.modelOrigins, pinnedLanguages: config.pinnedLanguages })
const worker = new TinyASRWorker({ get: (name) => services[name] }, config, store)
worker.subscribe(() => {})
memory('process-start')
worker.inspect()
await waitFor(() => worker.snapshot().phase !== 'checking')
worker.prepare()
await waitFor(() => worker.snapshot().phase !== 'checking' && worker.snapshot().phase !== 'downloading' && !worker.preparing)
memory('prepared-no-worker')
const english = samples(join(cache, 'jfk-canonical.wav'))
const bengali = samples(join(cache, 'bn-voice1-16k.wav'))
const first = await runStream(worker, english)
memory('english-finished', { wasmMiB: mib(first.wasmMemoryBytes) })
const mixed = await runStream(worker, concatSamples(english, new Float32Array(1.6 * 16000), bengali))
memory('multilingual-finished', { wasmMiB: mib(mixed.wasmMemoryBytes) })
await new Promise((resolve) => setTimeout(resolve, 1800))
globalThis.gc?.()
memory('after-idle', { workerRunning: worker.worker !== undefined, phase: worker.snapshot().phase })
await worker.dispose()
