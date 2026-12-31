// Developer probe: TinyASR streaming sessions, TinyLID English/Bangla detection, and WASM memory.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cache = join(root, '.cache')
const wasm = await WebAssembly.instantiate(readFileSync(join(root, 'vendor', 'tinyasr', 'tinyasr-relaxed.wasm')), {
  env: { now: () => performance.now() / 1000 },
})
const x = wasm.instance.exports
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const memory = () => new Uint8Array(x.memory.buffer)
const alloc = (length) => {
  const pointer = x.tinyasr_alloc(Math.max(1, length))
  if (!pointer) throw new Error('TinyASR runtime ran out of memory')
  return pointer
}
const free = (pointer, length) => { if (pointer) x.tinyasr_dealloc(pointer, Math.max(1, length)) }
const put = (data) => { const pointer = alloc(data.length); memory().set(data, pointer); return { pointer, length: data.length } }
const cstr = (text) => {
  const raw = encoder.encode(`${text}\0`)
  const pointer = alloc(raw.length)
  memory().set(raw, pointer)
  return { pointer, length: raw.length }
}
const readCString = (pointer) => {
  if (!pointer) return ''
  const bytes = memory()
  let end = pointer
  while (bytes[end]) end++
  return decoder.decode(bytes.subarray(pointer, end))
}
const errPtr = alloc(1024)
memory()[errPtr] = 0

function decodeWav(path) {
  const bytes = readFileSync(path)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const samples = new Float32Array((bytes.length - 44) / 2)
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(44 + i * 2, true) / 32768
  return samples
}

const vad = gunzipSync(readFileSync(join(cache, 'silero_vad.onnx.gz')))

function loadModel(gzPath) {
  const asr = gunzipSync(readFileSync(gzPath))
  const asrBuf = put(asr)
  const vadBuf = put(vad)
  const started = performance.now()
  const model = x.tinyasr_load(asrBuf.pointer, asrBuf.length, vadBuf.pointer, vadBuf.length, errPtr, 1024)
  const error = readCString(errPtr)
  free(asrBuf.pointer, asrBuf.length)
  free(vadBuf.pointer, vadBuf.length)
  if (!model) throw new Error(`tinyasr_load: ${error}`)
  return { model, loadMs: performance.now() - started, rawBytes: asr.length }
}

const lidBytes = gunzipSync(readFileSync(join(cache, 'tinylid.bin.gz')))
const lidBuf = x.tinylid_alloc(lidBytes.length)
memory().set(lidBytes, lidBuf)
const lid = x.tinylid_load(lidBuf, lidBytes.length)
x.tinylid_dealloc(lidBuf, lidBytes.length)
if (!lid) throw new Error('tinylid_load failed')
const vadLid = x.tinylid_alloc(vad.length)
memory().set(vad, vadLid)
const lidVadOk = x.tinylid_set_vad(lid, vadLid, vad.length)
x.tinylid_dealloc(vadLid, vad.length)
console.log('tinylid', { loaded: true, setVad: lidVadOk, languages: x.tinylid_num_languages(lid), wasmMemory: x.memory.buffer.byteLength })

function detectLanguage(samples, candidates) {
  const audioPtr = alloc(samples.length * 4)
  new Float32Array(x.memory.buffer, audioPtr, samples.length).set(samples)
  const outPtr = alloc(samples.length * 4)
  const speechSamples = Number(x.tinylid_speech(lid, audioPtr, samples.length, outPtr))
  const limit = speechSamples > 30 * 16000 ? 30 * 16000 : speechSamples
  const candidatesBuf = cstr(candidates)
  const langOut = alloc(32)
  const probPtr = alloc(4)
  const rc = x.tinylid_detect(lid, outPtr, limit, candidatesBuf.pointer, langOut, 32, probPtr)
  const lang = readCString(langOut)
  const probability = new Float32Array(x.memory.buffer, probPtr, 1)[0]
  free(audioPtr, samples.length * 4)
  free(outPtr, samples.length * 4)
  free(candidatesBuf.pointer, candidatesBuf.length)
  free(langOut, 32)
  free(probPtr, 4)
  return { rc, speechSeconds: speechSamples / 16000, language: lang, probability }
}

const files = {
  en: join(cache, 'jfk-canonical.wav'),
  bn: join(cache, 'bn-voice1-16k.wav'),
}
for (const [code, file] of Object.entries(files)) {
  const samples = decodeWav(file)
  console.log('detect', code, decodeWav(file).length / 16000, detectLanguage(samples, 'en,bn'))
}

function wordsToText(words) {
  let text = ''
  for (const [index, word] of words.entries()) {
    if (word.text === '\n' || word.text === '\n\n') { text += word.text; continue }
    if (index > 0 && !word.join && !text.endsWith('\n')) text += ' '
    text += word.text
  }
  return text.trim()
}

async function stream(code, file, modelPath, beam) {
  const samples = decodeWav(file)
  const loaded = loadModel(modelPath)
  const language = cstr(code)
  const session = x.tinyasr_session_new(loaded.model, language.pointer, x.tinyasr_clock(), beam, 1, errPtr, 1024)
  const sessionError = readCString(errPtr)
  free(language.pointer, language.length)
  if (!session) throw new Error(`tinyasr_session_new: ${sessionError}`)
  let committed = []
  let partial = []
  let events = 0
  let firstPartialMs = null
  const started = performance.now()
  const apply = (json) => {
    if (!json) return
    const list = JSON.parse(json)
    for (const event of list) {
      events++
      if (event.type === 'commit') { committed.push(...event.words); partial = [] }
      else if (event.type === 'replace') { committed = [...event.words]; partial = [] }
      else if (event.type === 'partial') { partial = [...event.open, ...event.tail]; if (firstPartialMs === null && partial.length) firstPartialMs = performance.now() - started }
    }
  }
  const push = (chunk) => {
    const pointer = alloc(chunk.length * 4)
    new Float32Array(x.memory.buffer, pointer, chunk.length).set(chunk)
    const out = x.tinyasr_session_push(session, pointer, chunk.length)
    x.tinyasr_dealloc(pointer, chunk.length * 4)
    apply(out ? readCString(out) : null)
  }
  const chunkMs = x.tinyasr_chunk_ms(loaded.model)
  for (let at = 0; at < samples.length; at += 3200) push(samples.subarray(at, Math.min(at + 3200, samples.length)))
  apply(readCString(x.tinyasr_session_finish(session)))
  const totalMs = performance.now() - started
  const text = wordsToText(committed)
  console.log('stream', {
    code, beam, chunkMs, audioSeconds: samples.length / 16000, wallMs: Math.round(totalMs), rtf: (totalMs / 1000) / (samples.length / 16000),
    events, firstPartialMs: firstPartialMs === null ? null : Math.round(firstPartialMs), text,
    wasmMemoryAfter: x.memory.buffer.byteLength, loadMs: Math.round(loaded.loadMs), rawBytes: loaded.rawBytes,
  })
  x.tinyasr_session_free(session)
  x.tinyasr_free(loaded.model)
  global.gc?.()
  return text
}

for (const beam of [1, 4]) {
  await stream('en', files.en, join(cache, 'en-ru-uk.tzf.gz'), beam)
  await stream('bn', files.bn, join(cache, 'bn-dedicated.tzf.gz'), beam)
}
console.log('memory', { wasmMemory: x.memory.buffer.byteLength, rss: process.memoryUsage().rss, heapUsed: process.memoryUsage().heapUsed })
