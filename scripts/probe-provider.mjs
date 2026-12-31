import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ArtifactStore } from '../src/downloads.js'
import { TinyASRWorker } from '../src/recognizer.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = join(root, '.cache')
const runtime = join(cache, 'runtime')
mkdirSync(join(runtime, 'models'), { recursive: true })
copyFileSync(join(cache, 'silero_vad.onnx.gz'), join(runtime, 'silero_vad.onnx.gz'))
copyFileSync(join(cache, 'tinypar.tpar.gz'), join(runtime, 'tinypar.tpar.gz'))
copyFileSync(join(cache, 'en-ru-uk.tzf.gz'), join(runtime, 'models', 'en-ru-uk.tzf.gz'))

const services = { speechToText: { snapshot: () => ({ selection: { language: 'en', providerId: 'tinyasr-local' } }) } }
const ctx = { get: (name) => services[name] }
const config = {
  dataRoot: runtime,
  language: 'en',
  modelOrigins: ['https://huggingface.co'],
  prepareTimeoutMs: 60_000,
  inferenceTimeoutMs: 60_000,
  idleTimeoutMs: 0,
  maxPending: 4,
  pinnedLanguages: ['en', 'bn'],
  autoDetect: true,
  wasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr.wasm'),
  relaxedWasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr-relaxed.wasm'),
}
const store = new ArtifactStore(runtime, { origins: config.modelOrigins })
const worker = new TinyASRWorker(ctx, config, store)
worker.subscribe(() => {})
console.log('inspect', await store.inspect('en'))
worker.inspect()
await new Promise((resolve) => setTimeout(resolve, 50))
while (worker.snapshot().phase === 'checking') await new Promise((resolve) => setTimeout(resolve, 20))
console.log('prepared phase', worker.snapshot())

const wav = readFileSync(join(cache, 'jfk-canonical.wav'))
const started = performance.now()
const result = await worker.transcribe({ audio: wav, language: 'en' }, new AbortController().signal)
console.log(JSON.stringify({ ...result, wallSeconds: (performance.now() - started) / 1000, phase: worker.snapshot().phase }, null, 2))
await worker.dispose()
