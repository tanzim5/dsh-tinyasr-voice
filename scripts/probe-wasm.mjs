import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const wasmPath = join(root, 'vendor', 'tinyasr', 'tinyasr.wasm')
const cache = join(root, '.cache')
const wasm = await WebAssembly.instantiate(readFileSync(wasmPath), {
  env: { now: () => performance.now() / 1000 },
})
const x = wasm.instance.exports

const decode = (bytes) => new TextDecoder().decode(bytes)
const bytes = () => new Uint8Array(x.memory.buffer)
const cstr = (text) => {
  const raw = new TextEncoder().encode(`${text}\0`)
  const ptr = x.tinyasr_alloc(raw.length)
  bytes().set(raw, ptr)
  return { ptr, len: raw.length }
}
const put = (data) => {
  const ptr = x.tinyasr_alloc(data.length)
  bytes().set(data, ptr)
  return { ptr, len: data.length }
}
const readCString = (ptr) => {
  if (!ptr) return ''
  const memory = bytes()
  let end = ptr
  while (memory[end]) end++
  return decode(memory.subarray(ptr, end))
}
const free = ({ ptr, len }) => x.tinyasr_dealloc(ptr, len)

const asr = gunzipSync(readFileSync(join(cache, 'en-ru-uk.tzf.gz')))
const vad = gunzipSync(readFileSync(join(cache, 'silero_vad.onnx.gz')))
const para = gunzipSync(readFileSync(join(cache, 'tinypar.tpar.gz')))
const asrBuf = put(asr)
const vadBuf = put(vad)
const paraBuf = put(para)
const err = x.tinyasr_alloc(512)
bytes()[err] = 0

const t0 = performance.now()
const models = x.tinyasr_load(asrBuf.ptr, asrBuf.len, vadBuf.ptr, vadBuf.len, err, 512)
if (!models) throw new Error(`tinyasr_load: ${readCString(err)}`)
const loadMs = performance.now() - t0
const version = x.tinyasr_version()
const langCount = x.tinyasr_lang_count(models)
const langs = Array.from({ length: langCount }, (_, i) => readCString(x.tinyasr_lang(models, i)))
const paraOk = x.tinyasr_set_para(models, paraBuf.ptr, paraBuf.len, err, 512)
if (!paraOk) throw new Error(`tinyasr_set_para: ${readCString(err)}`)

const wav = readFileSync(join(cache, 'jfk.wav'))
const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
if (decode(wav.subarray(0, 4)) !== 'RIFF' || decode(wav.subarray(8, 12)) !== 'WAVE') throw new Error('not WAV')
let offset = 12
let fmt = null
let data = null
while (offset + 8 <= wav.length) {
  const id = decode(wav.subarray(offset, offset + 4))
  const size = view.getUint32(offset + 4, true)
  const body = offset + 8
  if (id === 'fmt ') fmt = { format: view.getUint16(body, true), channels: view.getUint16(body + 2, true), rate: view.getUint32(body + 4, true), bits: view.getUint16(body + 14, true) }
  if (id === 'data') data = wav.subarray(body, body + size)
  offset = body + size + (size % 2)
}
if (!fmt || !data) throw new Error('missing fmt/data chunk')
if (fmt.format !== 1 || fmt.channels !== 1 || fmt.rate !== 16000 || fmt.bits !== 16) throw new Error(`unexpected WAV format ${JSON.stringify(fmt)}`)
const samples = new Float32Array(data.length / 2)
const sampleView = new DataView(data.buffer, data.byteOffset, data.byteLength)
for (let i = 0; i < samples.length; i++) samples[i] = sampleView.getInt16(i * 2, true) / 32768

const lang = cstr('en')
const t1 = performance.now()
const file = x.tinyasr_file_new(models, lang.ptr, 4, err, 512)
if (!file) throw new Error(`tinyasr_file_new: ${readCString(err)}`)
const words = []
const drain = () => {
  for (let p; (p = x.tinyasr_file_next(file));) words.push(...JSON.parse(readCString(p)))
}
for (let at = 0; at < samples.length; at += 80000) {
  const chunk = samples.subarray(at, Math.min(at + 80000, samples.length))
  const ptr = x.tinyasr_alloc(chunk.length * 4)
  new Float32Array(x.memory.buffer, ptr, chunk.length).set(chunk)
  x.tinyasr_file_push(file, ptr, chunk.length)
  x.tinyasr_dealloc(ptr, chunk.length * 4)
  drain()
}
x.tinyasr_file_finish(file)
drain()
const inferenceMs = performance.now() - t1
const detectedLang = readCString(x.tinyasr_file_lang(file))

let text = ''
for (const [i, word] of words.entries()) {
  if (word.text === '\n' || word.text === '\n\n') {
    text += word.text
  } else {
    if (i > 0 && !word.join && !text.endsWith('\n')) text += ' '
    text += word.text
  }
}

console.log(JSON.stringify({
  version,
  langs,
  loadMs: Math.round(loadMs),
  inferenceMs: Math.round(inferenceMs),
  audioSeconds: samples.length / 16000,
  rtf: (inferenceMs / 1000) / (samples.length / 16000),
  detectedLang,
  words: words.length,
  text: text.trim(),
}, null, 2))

x.tinyasr_file_free(file)
x.tinyasr_free(models)
for (const b of [lang, paraBuf, vadBuf, asrBuf]) free(b)
x.tinyasr_dealloc(err, 512)
