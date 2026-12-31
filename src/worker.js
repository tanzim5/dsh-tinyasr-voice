/** TinyASR WebAssembly worker: live streaming sessions, TinyLID detection, and whole-file fallback. */
import { closeSync, createReadStream, openSync, readFileSync, readSync, statSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { parentPort, workerData } from 'node:worker_threads'

const SAMPLE_RATE = 16000
const DETECT_LIMIT = 30 * SAMPLE_RATE
const THRESHOLDS = [[1.5, 0.55], [2.5, 0.55], [5, 0.5], [10, 0.5], [20, 0.5]]
const DEFAULT_SEGMENT_PAUSE_MS = 1500

let x
let model
let currentPackId
let tinylid
let stream
let wasmError
const encoder = new TextEncoder()
const decoder = new TextDecoder()

function loadRuntime() {
  if (x || wasmError) {
    if (wasmError) throw wasmError
    return x
  }
  let lastError
  for (const path of [workerData.relaxedWasmPath, workerData.wasmPath].filter(Boolean)) {
    try {
      const bytes = readFileSync(path)
      if (!WebAssembly.validate(bytes)) throw new Error('WebAssembly build is not supported by this runtime')
      const module = new WebAssembly.Module(bytes)
      const instance = new WebAssembly.Instance(module, { env: { now: () => performance.now() / 1000 } })
      const exports = instance.exports
      if (typeof exports.memory !== 'object' || typeof exports.tinyasr_load !== 'function') {
        throw new Error('TinyASR runtime is missing expected exports')
      }
      x = exports
      return x
    } catch (error) {
      lastError = error
    }
  }
  wasmError = lastError ?? new Error('TinyASR runtime could not be loaded')
  throw wasmError
}

const memoryBytes = () => new Uint8Array(x.memory.buffer)
const alloc = (length) => {
  const pointer = x.tinyasr_alloc(Math.max(1, length))
  if (!pointer) throw new Error('TinyASR runtime ran out of memory')
  return pointer
}
const free = (pointer, length) => { if (pointer) x.tinyasr_dealloc(pointer, Math.max(1, length)) }
const putBytes = (data) => {
  const pointer = alloc(data.length)
  memoryBytes().set(data, pointer)
  return { pointer, length: data.length }
}
const putString = (value) => {
  const raw = encoder.encode(`${value}\0`)
  const pointer = alloc(raw.length)
  memoryBytes().set(raw, pointer)
  return { pointer, length: raw.length }
}
const readCString = (pointer) => {
  if (!pointer) return ''
  const memory = memoryBytes()
  let end = pointer
  while (memory[end]) end++
  return decoder.decode(memory.subarray(pointer, end))
}
const readError = (pointer) => readCString(pointer) || 'unknown TinyASR error'
const withErrorBuffer = (size, run) => {
  const pointer = alloc(size)
  memoryBytes()[pointer] = 0
  try { return { value: run(pointer, size), error: readError(pointer) } }
  finally { free(pointer, size) }
}

/** Uncompressed size from the gzip trailer, without allocating the file in JavaScript. */
function gzipSize(path) {
  const size = statSync(path).size
  if (size < 18) throw new Error(`TinyASR artifact is not a gzip file: ${path}`)
  const descriptor = openSync(path, 'r')
  try {
    const head = Buffer.alloc(2)
    const tail = Buffer.alloc(4)
    readSync(descriptor, head, 0, 2, 0)
    readSync(descriptor, tail, 0, 4, size - 4)
    if (head[0] !== 0x1f || head[1] !== 0x8b) throw new Error(`TinyASR artifact is not gzip-compressed: ${path}`)
    return tail.readUInt32LE(0)
  } finally {
    closeSync(descriptor)
  }
}

/** Stream a gzip artifact directly into WebAssembly memory instead of holding a second JS copy. */
async function readGzIntoWasm(path) {
  const length = gzipSize(path)
  const pointer = alloc(length)
  let offset = 0
  try {
    for await (const chunk of createReadStream(path).pipe(createGunzip())) {
      if (offset + chunk.length > length) throw new Error(`TinyASR artifact is larger than its gzip trailer: ${path}`)
      memoryBytes().set(chunk, pointer + offset)
      offset += chunk.length
    }
    if (offset !== length) throw new Error(`TinyASR artifact size mismatch: ${path}`)
    return { pointer, length }
  } catch (error) {
    free(pointer, length)
    throw error
  }
}

function freeModel() {
  if (model) x.tinyasr_free(model)
  model = undefined
  currentPackId = undefined
}

function currentLanguages() {
  if (!model) return []
  const count = x.tinyasr_lang_count(model)
  const result = []
  for (let index = 0; index < count; index++) result.push(readCString(x.tinyasr_lang(model, index)))
  return result
}

async function loadModel(message) {
  const runtime = loadRuntime()
  if (model && currentPackId === message.packId) {
    return { version: runtime.tinyasr_version(), languages: currentLanguages(), wasmMemoryBytes: runtime.memory.buffer.byteLength }
  }
  freeModel()
  const started = performance.now()
  let asrBuffer
  let vadBuffer
  let paraBuffer
  let success = false
  try {
    asrBuffer = await readGzIntoWasm(message.modelPath)
    vadBuffer = await readGzIntoWasm(message.vadPath)
    if (message.paragraphPath) paraBuffer = await readGzIntoWasm(message.paragraphPath)
    const loaded = withErrorBuffer(512, (errPointer, errLength) =>
      x.tinyasr_load(asrBuffer.pointer, asrBuffer.length, vadBuffer.pointer, vadBuffer.length, errPointer, errLength))
    if (!loaded.value) throw new Error(`TinyASR model load failed: ${loaded.error}`)
    model = loaded.value
    currentPackId = message.packId
    if (paraBuffer) {
      const paragraph = withErrorBuffer(512, (errPointer, errLength) =>
        x.tinyasr_set_para(model, paraBuffer.pointer, paraBuffer.length, errPointer, errLength))
      if (!paragraph.value) throw new Error(`TinyASR paragraph model failed: ${paragraph.error}`)
    }
    success = true
    return {
      version: runtime.tinyasr_version(),
      languages: currentLanguages(),
      loadMs: Math.round(performance.now() - started),
      wasmMemoryBytes: runtime.memory.buffer.byteLength,
    }
  } finally {
    if (asrBuffer) free(asrBuffer.pointer, asrBuffer.length)
    if (vadBuffer) free(vadBuffer.pointer, vadBuffer.length)
    if (paraBuffer) free(paraBuffer.pointer, paraBuffer.length)
    if (!success) freeModel()
  }
}

async function ensureTinylid(message) {
  loadRuntime()
  if (tinylid) return
  if (!message.tinylidPath) throw new Error('TinyLID model path is unavailable')
  const modelBuffer = await readGzIntoWasm(message.tinylidPath)
  try {
    const loaded = x.tinylid_load(modelBuffer.pointer, modelBuffer.length)
    if (!loaded) throw new Error('TinyLID model load failed')
    tinylid = loaded
  } finally {
    free(modelBuffer.pointer, modelBuffer.length)
  }
  if (message.vadPath) {
    const vadBuffer = await readGzIntoWasm(message.vadPath)
    try {
      if (x.tinylid_set_vad(tinylid, vadBuffer.pointer, vadBuffer.length) !== 0) {
        throw new Error('TinyLID could not use the VAD model')
      }
    } finally {
      free(vadBuffer.pointer, vadBuffer.length)
    }
  }
}

function freeTinylid() {
  if (tinylid) x.tinylid_free(tinylid)
  tinylid = undefined
}

function decodeWav(bytes) {
  if (bytes.length < 46) throw new Error('Audio is too short')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const ascii = (start, end) => decoder.decode(bytes.subarray(start, end))
  if (ascii(0, 4) !== 'RIFF' || ascii(8, 12) !== 'WAVE' || ascii(12, 16) !== 'fmt ' || ascii(36, 40) !== 'data') {
    throw new Error('Audio must be a canonical PCM16 WAV')
  }
  if (view.getUint32(16, true) !== 16 || view.getUint16(20, true) !== 1 || view.getUint16(22, true) !== 1
    || view.getUint32(24, true) !== SAMPLE_RATE || view.getUint32(28, true) !== 32000
    || view.getUint16(32, true) !== 2 || view.getUint16(34, true) !== 16
    || view.getUint32(4, true) !== bytes.length - 8 || view.getUint32(40, true) !== bytes.length - 44
    || (bytes.length - 44) % 2 !== 0) {
    throw new Error('Audio must be 16 kHz mono PCM16 WAV')
  }
  const samples = new Float32Array((bytes.length - 44) / 2)
  for (let index = 0; index < samples.length; index++) samples[index] = view.getInt16(44 + index * 2, true) / 32768
  return samples
}

function wordsToText(words) {
  let text = ''
  for (const [index, word] of words.entries()) {
    if (word.text === '\n' || word.text === '\n\n') {
      text += word.text
      continue
    }
    if (index > 0 && !word.join && !text.endsWith('\n')) text += ' '
    text += word.text
  }
  return text.trim()
}

function detectLanguageFromSamples(samples, candidates) {
  if (!tinylid) throw new Error('TinyLID model is not loaded')
  const count = Math.min(samples.length, DETECT_LIMIT)
  if (count < SAMPLE_RATE / 2) return null
  const audioPointer = alloc(count * 4)
  const speechPointer = alloc(count * 4)
  const candidatesBuffer = putString(candidates)
  const languagePointer = alloc(32)
  const probabilityPointer = alloc(4)
  try {
    new Float32Array(x.memory.buffer, audioPointer, count).set(samples.subarray(0, count))
    const speechSamples = Number(x.tinylid_speech(tinylid, audioPointer, count, speechPointer))
    if (speechSamples <= 0) return null
    const usedSamples = Math.min(speechSamples, DETECT_LIMIT)
    const result = x.tinylid_detect(tinylid, speechPointer, usedSamples, candidatesBuffer.pointer, languagePointer, 32, probabilityPointer)
    if (result !== 1) return null
    const language = readCString(languagePointer)
    if (!language) return null
    const probability = new Float32Array(x.memory.buffer, probabilityPointer, 1)[0]
    return { language, probability, speechSeconds: speechSamples / SAMPLE_RATE }
  } finally {
    free(audioPointer, count * 4)
    free(speechPointer, count * 4)
    free(candidatesBuffer.pointer, candidatesBuffer.length)
    free(languagePointer, 32)
    free(probabilityPointer, 4)
  }
}

async function detectWav(message) {
  loadRuntime()
  if (!Array.isArray(message.candidates) || message.candidates.length === 0) throw new Error('TinyASR has no languages to detect')
  await ensureTinylid({ tinylidPath: message.tinylidPath, vadPath: message.vadPath })
  const samples = decodeWav(message.audio)
  const result = detectLanguageFromSamples(samples, message.candidates.join(','))
  if (!result) throw new Error('TinyASR could not detect the spoken language')
  return result
}

function applyEvents(target, json) {
  if (!json) return false
  let events
  try { events = JSON.parse(json) } catch { return false }
  if (!Array.isArray(events)) return false
  let activity = false
  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue
    if (event.type === 'commit') {
      const words = Array.isArray(event.words) ? event.words : []
      target.committed.push(...words)
      if (words.length > 0) activity = true
      target.open = []
      target.tail = []
    } else if (event.type === 'replace') {
      const words = Array.isArray(event.words) ? event.words : []
      target.committed = [...words]
      if (words.length > 0) activity = true
      target.open = []
      target.tail = []
    } else if (event.type === 'partial') {
      target.open = Array.isArray(event.open) ? [...event.open] : []
      target.tail = Array.isArray(event.tail) ? [...event.tail] : []
      if (target.open.length > 0 || target.tail.length > 0) activity = true
    }
  }
  return activity
}

function transcriptText(target) {
  return wordsToText([...(target.historyWords ?? []), ...target.committed, ...target.open, ...target.tail])
}

function pushSession(target, samples) {
  const pointer = alloc(samples.length * 4)
  let output
  try {
    new Float32Array(x.memory.buffer, pointer, samples.length).set(samples)
    output = x.tinyasr_session_push(target.session, pointer, samples.length)
  } finally {
    x.tinyasr_dealloc(pointer, samples.length * 4)
  }
  return applyEvents(target, readCString(output))
}

async function createSession(target, language) {
  const pack = target.packs[language]
  if (!pack) throw new Error(`TinyASR has no model for the selected language: ${language}`)
  await loadModel({
    packId: pack.packId,
    modelPath: pack.modelPath,
    vadPath: pack.vadPath,
    paragraphPath: pack.paragraphPath,
  })
  const runtime = loadRuntime()
  const languageBuffer = putString(pack.runtimeCode || language)
  try {
    const created = withErrorBuffer(512, (errPointer, errLength) =>
      x.tinyasr_session_new(model, languageBuffer.pointer, runtime.tinyasr_clock(), target.beam, 1, errPointer, errLength))
    if (!created.value) throw new Error(`TinyASR could not start streaming: ${created.error}`)
    target.session = created.value
  } finally {
    free(languageBuffer.pointer, languageBuffer.length)
  }
  target.language = language
  target.committed = []
  target.open = []
  target.tail = []
}

function recentAudio(target) {
  const length = Math.min(target.segmentSamples ?? target.totalSamples, DETECT_LIMIT)
  const result = new Float32Array(length)
  let offset = 0
  for (const chunk of target.chunks) {
    if (offset >= length) break
    const take = Math.min(chunk.length, length - offset)
    result.set(take === chunk.length ? chunk : chunk.subarray(0, take), offset)
    offset += take
  }
  return result
}

function detectStream(target) {
  if (!tinylid || target.candidates.length < 2) return null
  return detectLanguageFromSamples(recentAudio(target), target.candidates.join(','))
}

async function switchLanguage(target, language, probability) {
  if (target.session) {
    x.tinyasr_session_free(target.session)
    target.session = undefined
  }
  target.language = language
  target.probability = probability
  target.confirmed = true
  await createSession(target, language)
  let activity = false
  for (const chunk of target.chunks) activity = pushSession(target, chunk) || activity
  if (activity) target.lastActivitySample = target.totalSamples
}

/** Close the current sentence segment, keep its words, and release its audio/session. */
async function finalizeSegment(target, probability = null) {
  if (!target.session) return
  if (probability !== null) target.probability = probability
  const output = x.tinyasr_session_finish(target.session)
  applyEvents(target, readCString(output))
  target.historyWords.push(...target.committed)
  target.committed = []
  target.open = []
  target.tail = []
  x.tinyasr_session_free(target.session)
  target.session = undefined
  target.chunks = []
  target.segmentSamples = 0
  target.thresholdIndex = 0
  target.nextCheckAt = THRESHOLDS[0][0] + 0.15
  target.confirmed = false
  target.lastActivitySample = target.totalSamples
}

async function streamStart(message) {
  if (stream) throw new Error('A TinyASR streaming session is already active')
  const runtime = loadRuntime()
  const created = {
    id: message.streamId,
    packs: message.packs,
    candidates: Array.isArray(message.candidates) ? message.candidates : [],
    beam: message.beam ?? 1,
    chunks: [],
    segmentSamples: 0,
    historyWords: [],
    lastActivitySample: 0,
    pauseSamples: Math.floor((Number(message.segmentPauseMs) || DEFAULT_SEGMENT_PAUSE_MS) * SAMPLE_RATE / 1000),
    totalSamples: 0,
    committed: [],
    open: [],
    tail: [],
    language: message.language,
    session: undefined,
    thresholdIndex: 0,
    nextCheckAt: THRESHOLDS[0][0] + 0.15,
    confirmed: false,
    probability: 0,
    startedAt: performance.now(),
    maxSamples: Math.floor((message.maxDurationSeconds || 120) * SAMPLE_RATE),
  }
  if (created.candidates.length > 1) {
    await ensureTinylid({ tinylidPath: message.tinylidPath, vadPath: message.vadPath })
  }
  await createSession(created, message.language)
  stream = created
  return {
    id: created.id,
    language: created.language,
    candidates: created.candidates,
    text: '',
    wasmMemoryBytes: runtime.memory.buffer.byteLength,
  }
}

async function streamPush(message) {
  const current = stream
  if (!current || current.id !== message.streamId) throw new Error('TinyASR streaming session is not active')
  let audio = message.audio
  if (!(audio instanceof Float32Array)) audio = new Float32Array(audio)
  if (audio.length === 0) {
    return {
      reset: false,
      text: transcriptText(current),
      language: current.language,
      probability: current.probability,
      audioSeconds: current.totalSamples / SAMPLE_RATE,
    }
  }
  if (current.totalSamples + audio.length > current.maxSamples) throw new Error('TinyASR recording exceeds the maximum duration')
  const multilingual = current.candidates.length > 1
  current.totalSamples += audio.length
  if (multilingual) {
    if (!current.session) await createSession(current, current.language)
    current.chunks.push(audio)
    current.segmentSamples += audio.length
  }
  if (!current.session) await createSession(current, current.language)
  const activity = pushSession(current, audio)
  if (activity) current.lastActivitySample = current.totalSamples
  let reset = false
  if (multilingual) {
    if (current.thresholdIndex < THRESHOLDS.length) {
      const audioSeconds = current.segmentSamples / SAMPLE_RATE
      if (audioSeconds >= current.nextCheckAt) {
        const result = detectStream(current)
        if (!result) {
          current.nextCheckAt = audioSeconds + 0.5
        } else {
          current.probability = result.probability
          const [thresholdSeconds, minimumProbability] = THRESHOLDS[current.thresholdIndex]
          if (result.speechSeconds < thresholdSeconds) {
            current.nextCheckAt = audioSeconds + 0.5
          } else {
            current.thresholdIndex++
            current.nextCheckAt = current.thresholdIndex < THRESHOLDS.length
              ? THRESHOLDS[current.thresholdIndex][0] + 0.15
              : Number.POSITIVE_INFINITY
            if (result.language === current.language) {
              if (result.probability >= minimumProbability) current.confirmed = true
            } else if (current.packs[result.language] && result.probability >= (current.confirmed ? 0.75 : minimumProbability)) {
              await switchLanguage(current, result.language, result.probability)
              reset = true
            }
          }
        }
      }
    }
    // A pause ends the current sentence segment. Keep its words but release its
    // session and audio so the next sentence can use another language without
    // replaying the whole recording.
    const segmentText = wordsToText([...current.committed, ...current.open, ...current.tail])
    if (current.session && segmentText.length > 0 && current.totalSamples - current.lastActivitySample >= current.pauseSamples) {
      const result = detectStream(current)
      if (result) {
        current.probability = result.probability
        if (result.language !== current.language && current.packs[result.language] && result.probability >= 0.5) {
          await switchLanguage(current, result.language, result.probability)
          reset = true
        }
      }
      await finalizeSegment(current)
    }
  }
  return {
    reset,
    text: transcriptText(current),
    language: current.language,
    probability: current.probability,
    audioSeconds: current.totalSamples / SAMPLE_RATE,
  }
}

async function streamFinish(message) {
  const current = stream
  if (!current || current.id !== message.streamId) throw new Error('TinyASR streaming session is not active')
  try {
    if (current.candidates.length > 1 && current.session) {
      const result = detectStream(current)
      if (result) {
        current.probability = result.probability
        if (result.language !== current.language && current.packs[result.language] && result.probability >= 0.5) {
          await switchLanguage(current, result.language, result.probability)
        }
      }
    }
    if (current.session) {
      const output = x.tinyasr_session_finish(current.session)
      applyEvents(current, readCString(output))
      current.historyWords.push(...current.committed)
      current.committed = []
      current.open = []
      current.tail = []
      x.tinyasr_session_free(current.session)
      current.session = undefined
    }
    const result = {
      text: transcriptText(current),
      language: current.language,
      probability: current.probability,
      audioSeconds: current.totalSamples / SAMPLE_RATE,
      inferenceSeconds: (performance.now() - current.startedAt) / 1000,
      wasmMemoryBytes: x.memory.buffer.byteLength,
    }
    current.chunks = []
    current.segmentSamples = 0
    if (stream === current) stream = undefined
    return result
  } catch (error) {
    if (current.session) x.tinyasr_session_free(current.session)
    current.session = undefined
    if (stream === current) stream = undefined
    throw error
  }
}

function streamCancel(message) {
  if (stream && (!message.streamId || stream.id === message.streamId)) {
    if (stream.session) x.tinyasr_session_free(stream.session)
    stream = undefined
  }
  return null
}

function transcribe(message) {
  loadRuntime()
  if (!model) throw new Error('No TinyASR model is loaded')
  const samples = decodeWav(message.audio)
  const started = performance.now()
  const language = putString(message.language)
  const fileResult = withErrorBuffer(512, (errPointer, errLength) =>
    x.tinyasr_file_new(model, language.pointer, message.beam ?? 4, errPointer, errLength))
  free(language.pointer, language.length)
  if (!fileResult.value) throw new Error(`TinyASR could not start recognition: ${fileResult.error}`)
  const file = fileResult.value
  const words = []
  const drain = () => {
    for (let pointer; (pointer = x.tinyasr_file_next(file));) {
      const piece = JSON.parse(readCString(pointer))
      if (Array.isArray(piece)) words.push(...piece)
    }
  }
  try {
    for (let offset = 0; offset < samples.length; offset += 80000) {
      const chunk = samples.subarray(offset, Math.min(offset + 80000, samples.length))
      const pointer = alloc(chunk.length * 4)
      new Float32Array(x.memory.buffer, pointer, chunk.length).set(chunk)
      x.tinyasr_file_push(file, pointer, chunk.length)
      x.tinyasr_dealloc(pointer, chunk.length * 4)
      drain()
    }
    x.tinyasr_file_finish(file)
    drain()
  } finally {
    x.tinyasr_file_free(file)
  }
  return {
    text: wordsToText(words),
    audioSeconds: samples.length / SAMPLE_RATE,
    inferenceSeconds: (performance.now() - started) / 1000,
    words: words.length,
  }
}

async function handleMessage(message) {
  switch (message.type) {
    case 'load': return await loadModel(message)
    case 'detect_language': return await detectWav(message)
    case 'transcribe': return transcribe(message)
    case 'stream_start': return await streamStart(message)
    case 'stream_push': return await streamPush(message)
    case 'stream_finish': return await streamFinish(message)
    case 'stream_cancel': return streamCancel(message)
    case 'dispose':
      streamCancel({})
      freeTinylid()
      freeModel()
      return null
    default: throw new Error(`Unknown TinyASR worker message: ${message.type}`)
  }
}

let queue = Promise.resolve()
parentPort.on('message', (message) => {
  queue = queue.then(async () => {
    try {
      const result = await handleMessage(message)
      parentPort.postMessage({ id: message.id, ok: true, result })
    } catch (error) {
      parentPort.postMessage({ id: message.id, ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  })
})
