// Developer probe: provider-owned streaming, multilingual TinyLID switching, pause segmentation, and idle reclamation.
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ArtifactStore } from '../src/downloads.js'
import { TinyASRWorker } from '../src/recognizer.js'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cache = join(root, '.cache')
const dataRoot = join(cache, 'streaming-root')
rmSync(dataRoot, { recursive: true, force: true })
mkdirSync(join(dataRoot, 'models'), { recursive: true })
copyFileSync(join(cache, 'silero_vad.onnx.gz'), join(dataRoot, 'silero_vad.onnx.gz'))
copyFileSync(join(cache, 'tinypar.tpar.gz'), join(dataRoot, 'tinypar.tpar.gz'))
copyFileSync(join(cache, 'tinylid.bin.gz'), join(dataRoot, 'tinylid.bin.gz'))
copyFileSync(join(cache, 'en-ru-uk.tzf.gz'), join(dataRoot, 'models', 'en-ru-uk.tzf.gz'))
copyFileSync(join(cache, 'bn-dedicated.tzf.gz'), join(dataRoot, 'models', 'bn.tzf.gz'))

function samples(path) {
  const bytes = readFileSync(path)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const result = new Float32Array((bytes.length - 44) / 2)
  for (let i = 0; i < result.length; i++) result[i] = view.getInt16(44 + i * 2, true) / 32768
  return result
}

const services = { speechToText: { snapshot: () => ({ selection: { language: 'auto', providerId: 'tinyasr-local' } }) } }
const ctx = { get: (name) => services[name] }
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
  wasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr.wasm'),
  relaxedWasmPath: join(root, 'vendor', 'tinyasr', 'tinyasr-relaxed.wasm'),
}
const store = new ArtifactStore(dataRoot, { origins: config.modelOrigins, pinnedLanguages: config.pinnedLanguages })
const worker = new TinyASRWorker(ctx, config, store)
worker.subscribe(() => {})
worker.inspect()
await waitFor(() => worker.snapshot().phase !== 'checking')
console.log('initial phase', worker.snapshot().phase)
worker.prepare()
await waitFor(() => worker.snapshot().phase !== 'checking' && worker.snapshot().phase !== 'downloading' && !worker.preparing)
console.log('prepared phase', worker.snapshot().phase, 'auto assets', await store.inspect('auto'))

async function waitFor(predicate, timeout = 60_000) {
  const deadline = Date.now() + timeout
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('timed out waiting for TinyASR state')
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

async function stream(name, audio, maxDurationSeconds = 120, streamOptions = {}) {
  const started = performance.now()
  const session = await worker.streamStart({ owner: 'probe', maxDurationSeconds, ...streamOptions })
  let text = ''
  let partialUpdates = 0
  let resets = 0
  let firstTextMs = null
  const languageHistory = []
  for (let offset = 0; offset < audio.length; offset += 3200) {
    const chunk = audio.subarray(offset, Math.min(offset + 3200, audio.length))
    const result = await worker.streamPush(session.id, chunk)
    if (result.reset) { resets++; languageHistory.push(`reset:${result.language}`) }
    else if (languageHistory[languageHistory.length - 1] !== result.language) languageHistory.push(result.language)
    if (result.text && firstTextMs === null) firstTextMs = performance.now() - started
    if (result.text !== text) { text = result.text; partialUpdates++ }
  }
  const final = await worker.streamFinish(session.id)
  final.startCandidates = session.candidates
  console.log(name, JSON.stringify({
    language: final.language,
    probability: Number(final.probability?.toFixed(3)),
    audioSeconds: Number(final.audioSeconds.toFixed(2)),
    wallSeconds: Number(((performance.now() - started) / 1000).toFixed(2)),
    rtf: Number((((performance.now() - started) / 1000) / final.audioSeconds).toFixed(2)),
    firstTextMs: firstTextMs === null ? null : Math.round(firstTextMs),
    partialUpdates,
    resets,
    languageHistory,
    text: final.text,
    wasmMemoryBytes: final.wasmMemoryBytes,
  }))
  return final
}

const english = await stream('stream-en', samples(join(cache, 'jfk-canonical.wav')), 120, { languages: ['en', 'bn'] })
const bengali = await stream('stream-bn-short', samples(join(cache, 'bn-voice1-16k.wav')))
const bengaliSamples = samples(join(cache, 'bn-voice1-16k.wav'))
const bengaliLong = new Float32Array(bengaliSamples.length * 2)
bengaliLong.set(bengaliSamples, 0)
bengaliLong.set(bengaliSamples, bengaliSamples.length)
const bengali2 = await stream('stream-bn-long', bengaliLong)

function concatSamples(...parts) {
  let total = 0
  for (const part of parts) total += part.length
  const result = new Float32Array(total)
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}
const pause = new Float32Array(Math.round(1.6 * 16000))
worker.lastStreamLanguage = 'en'
const englishThenBangla = await stream('stream-multilingual-en-bn', concatSamples(samples(join(cache, 'jfk-canonical.wav')), pause, bengaliSamples))
const banglaThenEnglish = await stream('stream-multilingual-bn-en', concatSamples(bengaliSamples, pause, samples(join(cache, 'jfk-canonical.wav'))))

if (!english.text.toLowerCase().includes('fellow americans')) throw new Error(`English streaming text is wrong: ${english.text}`)
if (english.language !== 'en') throw new Error(`English was not detected as en: ${english.language}`)
if (JSON.stringify(english.startCandidates) !== JSON.stringify(['en', 'bn'])) {
  throw new Error(`Selected Auto languages were not used: ${JSON.stringify(english.startCandidates)}`)
}
if (!bengali.text.includes('বাংলায়') || bengali.language !== 'bn') throw new Error(`Bangla streaming text is wrong: ${JSON.stringify(bengali)}`)
if (!bengali2.text.includes('বাংলায়') || bengali2.language !== 'bn') throw new Error(`Long Bangla streaming text is wrong: ${JSON.stringify(bengali2)}`)
if (!englishThenBangla.text.includes('fellow Americans') || !englishThenBangla.text.includes('বাংলায়') || englishThenBangla.language !== 'bn') {
  throw new Error(`English→Bangla multilingual segment is wrong: ${JSON.stringify(englishThenBangla)}`)
}
if (!banglaThenEnglish.text.includes('বাংলায়') || !banglaThenEnglish.text.includes('fellow Americans') || banglaThenEnglish.language !== 'en') {
  throw new Error(`Bangla→English multilingual segment is wrong: ${JSON.stringify(banglaThenEnglish)}`)
}

console.log('waiting for idle reclamation...')
await new Promise((resolve) => setTimeout(resolve, 1600))
console.log('after idle', JSON.stringify({ workerRunning: worker.worker !== undefined, phase: worker.snapshot().phase }))
if (worker.worker !== undefined) throw new Error('idle worker was not reclaimed')
await worker.dispose()
console.log('STREAMING PROVIDER OK')
