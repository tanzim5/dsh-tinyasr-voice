/** Managed TinyASR runtime: model preparation, one inference worker, streaming sessions, and idle reclamation. */
import { randomUUID } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import {
  MODEL_ORIGINS,
  PINNED_LANGUAGES,
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  packForLanguage,
  resolveAssetPaths,
  resolveSharedPaths,
} from './downloads.js'

export const MAX_AUTO_LANGUAGES = 8

function finalPhase(phase) {
  return phase === 'ready' || phase === 'standby' || phase === 'unprepared'
    || phase === 'failed' || phase === 'cancelled'
}

export class TinyASRWorker {
  constructor(ctx, config, store) {
    this.ctx = ctx
    this.config = config
    this.store = store
    this.listeners = new Set()
    this.pending = 0
    this.tail = Promise.resolve()
    this.lifetime = new AbortController()
    this.preparing = undefined
    this.worker = undefined
    this.idleTimer = undefined
    this.lastSelectedKey = undefined
    this.selectionChecking = false
    this.pendingLanguageRefresh = false
    this.stream = undefined
    this.lastStreamLanguage = undefined
    this.state = { phase: 'unprepared' }
    this.pinnedLanguages = (Array.isArray(config.pinnedLanguages) ? config.pinnedLanguages : PINNED_LANGUAGES)
      .filter((code) => Object.hasOwn(SUPPORTED_LANGUAGES_SET, code))
    if (this.pinnedLanguages.length === 0) this.pinnedLanguages = [...PINNED_LANGUAGES]
  }

  /** Resolve the saved DSH selection into one concrete target or multilingual auto mode. */
  selection() {
    let selected
    try {
      selected = this.ctx.get('speechToText')?.snapshot?.().selection?.language
    } catch {
      selected = undefined
    }
    if (selected === 'auto' && this.config.autoDetect !== false) {
      return { mode: 'auto', language: this.pinnedLanguages[0], candidates: [...this.pinnedLanguages], key: `auto:${this.pinnedLanguages.join(',')}` }
    }
    const language = normalizeLanguage(selected, this.config.language)
    return { mode: 'explicit', language, candidates: [language], key: `explicit:${language}` }
  }

  targetLanguage() {
    return this.selection().language
  }

  snapshot() {
    // The registry's snapshot() calls this snapshot; reading the registry synchronously here
    // would recurse. Reconcile selection in a later microtask with a re-entry guard instead.
    if (!this.selectionChecking && !this.lifetime.signal.aborted) {
      this.selectionChecking = true
      queueMicrotask(() => {
        try {
          const selected = this.selection().key
          if (this.lastSelectedKey === undefined) {
            this.lastSelectedKey = selected
          } else if (selected !== this.lastSelectedKey) {
            this.lastSelectedKey = selected
            if (this.preparing) this.pendingLanguageRefresh = true
            else this.inspect()
          }
        } catch {
          // The registry may be between compositions; a later snapshot retries.
        } finally {
          this.selectionChecking = false
        }
      })
    }
    return this.state
  }

  subscribe(listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  publish(state) {
    if (this.preparing && finalPhase(state.phase)) this.preparing.completed = true
    this.state = state
    for (const listener of this.listeners) listener()
  }

  runPreparation(run, downloadSource) {
    if (this.preparing) return false
    this.lifetime.signal.throwIfAborted()
    const abort = new AbortController()
    const task = { abort, settled: Promise.resolve(), completed: false, downloadSource }
    this.preparing = task
    const signal = AbortSignal.any([abort.signal, this.lifetime.signal, AbortSignal.timeout(this.config.prepareTimeoutMs)])
    task.settled = this.tail
      .then(async () => {
        signal.throwIfAborted()
        await run(signal)
      })
      .catch((error) => {
        if (this.lifetime.signal.aborted) return
        this.publish(abort.signal.aborted
          ? { phase: 'cancelled' }
          : { phase: 'failed', message: error instanceof Error ? error.message : String(error) })
      })
      .finally(() => {
        this.preparing = undefined
        if (this.pendingLanguageRefresh && !this.lifetime.signal.aborted) {
          this.pendingLanguageRefresh = false
          this.inspect()
        }
      })
    this.tail = task.settled.then(() => undefined, () => undefined)
    return true
  }

  /** Inspect cached artifacts without downloading or loading the recognizer. */
  inspect() {
    this.runPreparation(async (signal) => {
      this.publish({ phase: 'checking', startedAt: Date.now() })
      const selection = this.selection()
      const target = selection.mode === 'auto' ? 'auto' : selection.language
      const candidates = selection.mode === 'auto' ? this.store.cachedCandidates(selection.candidates) : selection.candidates
      const allowedPacks = new Set(candidates.map((code) => packForLanguage(code).model.id))
      if (this.worker && !allowedPacks.has(this.worker.packId)) await this.stop()
      const ready = await this.store.inspect(target)
      signal.throwIfAborted()
      const workerMatches = this.worker !== undefined && allowedPacks.has(this.worker.packId)
      this.publish({ phase: ready ? (workerMatches ? 'ready' : 'standby') : 'unprepared' })
    })
  }

  /** Start or join a Host-owned model download for the selected language (both pinned packs in auto mode). */
  prepare(options = {}) {
    const downloadSource = options.downloadSource
    if (downloadSource !== undefined) {
      const selected = new URL(downloadSource).origin
      const available = (this.config.modelOrigins ?? MODEL_ORIGINS).map((origin) => new URL(origin).origin)
      if (!available.includes(selected)) throw new Error(`TinyASR download source is unavailable: ${downloadSource}`)
    }
    if (this.preparing) {
      if (this.preparing.downloadSource !== downloadSource && !this.preparing.completed) {
        throw new Error('Cancel TinyASR preparation before changing its download source')
      }
      return
    }
    this.runPreparation(async (signal) => {
      const selection = this.selection()
      const target = selection.mode === 'auto' ? 'auto' : selection.language
      this.publish({ phase: 'checking', startedAt: Date.now() })
      await this.store.ensure(target, {
        downloadSource,
        signal,
        publish: (state) => this.publish(state),
      })
      signal.throwIfAborted()
      if (this.worker) {
        const candidates = selection.mode === 'auto' ? this.store.cachedCandidates(selection.candidates) : selection.candidates
        const allowedPacks = new Set(candidates.map((code) => packForLanguage(code).model.id))
        if (!allowedPacks.has(this.worker.packId)) {
          await this.stop()
          this.publish({ phase: 'standby' })
        } else if (this.state.phase !== 'ready') {
          this.publish({ phase: 'ready' })
        }
      } else {
        this.publish({ phase: 'standby' })
      }
    }, downloadSource)
  }

  /** Cancel unfinished preparation; completed downloads and a ready worker remain reusable. */
  async cancel() {
    const task = this.preparing
    if (!task) return
    if (!task.completed) {
      this.publish({ phase: 'cancelling', startedAt: Date.now() })
      task.abort.abort(new Error('TinyASR preparation cancelled'))
    }
    await task.settled
  }

  /** Transcribe one complete WAV recording (whole-file fallback for the DSH speech Remote). */
  transcribe(input, signal) {
    return this.enqueue(async (combined) => await this.execute(input, combined), signal)
  }

  enqueue(run, signal) {
    const combined = AbortSignal.any([signal, this.lifetime.signal])
    combined.throwIfAborted()
    if (this.pending >= this.config.maxPending) throw new Error('TinyASR transcription queue is full')
    clearTimeout(this.idleTimer)
    this.pending++
    const job = this.tail.then(async () => {
      combined.throwIfAborted()
      return await run(combined)
    })
    this.tail = job.then(() => undefined, () => undefined).finally(() => {
      this.pending--
      if (this.pending === 0) this.scheduleIdle()
    })
    return job
  }

  scheduleIdle() {
    clearTimeout(this.idleTimer)
    this.idleTimer = undefined
    const timeout = Number(this.config.idleTimeoutMs ?? 15000)
    if (!(timeout > 0) || this.pending > 0 || this.preparing || this.stream || !this.worker) return
    this.idleTimer = setTimeout(() => {
      this.idleTimer = undefined
      if (this.pending !== 0 || this.preparing || this.stream) return
      void this.stop().catch(() => undefined)
    }, timeout)
    this.idleTimer.unref?.()
  }

  async execute(input, signal) {
    const selection = this.selection()
    let language = SUPPORTED_LANGUAGES.includes(input.language) && input.language !== 'auto' ? input.language : undefined
    if (!language) {
      if (selection.mode === 'auto') {
        await this.store.ensure('auto', { signal, publish: (state) => this.publish(state) })
        signal.throwIfAborted()
        const candidates = this.store.cachedCandidates(selection.candidates)
        const initialPack = packForLanguage(selection.language)
        if (!this.worker) await this.start(signal, initialPack)
        else if (this.worker.packId !== initialPack.model.id) {
          await this.stop()
          await this.start(signal, initialPack)
        }
        const shared = resolveSharedPaths(this.store.dataRoot)
        const detection = await this.request({
          type: 'detect_language',
          audio: input.audio,
          candidates,
          tinylidPath: shared.tinylidPath,
          vadPath: shared.vadPath,
        }, signal)
        language = detection.language
        if (!SUPPORTED_LANGUAGES.includes(language)) throw new Error(`TinyASR detected an unsupported language: ${language}`)
      } else {
        language = selection.language
      }
    }
    const pack = packForLanguage(language)
    if (!(await this.store.inspect(language))) {
      await this.store.ensure(language, {
        signal,
        publish: (state) => this.publish(state),
      })
    }
    signal.throwIfAborted()
    if (this.worker && this.worker.packId !== pack.model.id) await this.stop()
    if (!this.worker) await this.start(signal, pack)
    try {
      const callSignal = AbortSignal.any([signal, AbortSignal.timeout(this.config.inferenceTimeoutMs)])
      const result = await this.request({
        type: 'transcribe',
        audio: input.audio,
        language: pack.runtimeCode,
      }, callSignal)
      this.publish({ phase: 'ready' })
      return {
        text: result.text,
        audioSeconds: result.audioSeconds,
        inferenceSeconds: result.inferenceSeconds,
      }
    } catch (error) {
      if (signal.aborted) {
        await this.stop()
        throw signal.reason ?? error
      }
      await this.stop()
      this.publish({ phase: 'standby' })
      if (error instanceof Error && error.name === 'TimeoutError') throw new Error('TinyASR transcription timed out')
      throw error instanceof Error ? error : new Error(String(error))
    }
  }

  /** Start a live streaming session; all configured candidate packs are already local, one is loaded at a time. */
  async streamStart(options = {}) {
    if (this.stream) throw new Error('A TinyASR recording is already active')
    if (this.pending > 0) throw new Error('TinyASR is busy transcribing another request')
    const selection = this.selection()
    let requestedLanguages = []
    if (selection.mode === 'auto' && options.languages !== undefined) {
      if (!Array.isArray(options.languages)) throw new Error('TinyASR Auto languages must be an array')
      for (const language of options.languages) {
        if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.includes(language)) {
          throw new Error(`TinyASR Auto language is unsupported: ${String(language)}`)
        }
      }
      requestedLanguages = [...new Set(options.languages)]
      if (requestedLanguages.length > MAX_AUTO_LANGUAGES) {
        throw new Error(`TinyASR Auto supports at most ${MAX_AUTO_LANGUAGES} languages at once`)
      }
    }
    const target = selection.mode === 'auto' ? 'auto' : selection.language
    if (!(await this.store.inspect(target)) || this.state.phase === 'unprepared' || this.state.phase === 'failed') {
      this.prepare()
      if (this.preparing) await this.preparing.settled
    }
    if (this.state.phase === 'failed') throw new Error(this.state.message || 'TinyASR preparation failed')
    if (!(await this.store.inspect(target))) throw new Error('TinyASR model files are not ready')
    const signal = this.lifetime.signal
    let candidates = selection.mode === 'auto' ? this.store.cachedCandidates(selection.candidates) : selection.candidates
    if (selection.mode === 'auto' && requestedLanguages.length > 0) {
      try {
        for (const language of requestedLanguages) {
          if (!(await this.store.inspect(language))) {
            await this.store.ensure(language, { signal, publish: (state) => this.publish(state) })
          }
        }
      } catch (error) {
        if (signal.aborted) throw signal.reason ?? error
        this.publish({ phase: 'failed', message: error instanceof Error ? error.message : String(error) })
        this.scheduleIdle()
        throw error
      }
      candidates = requestedLanguages
    }
    const initialLanguage = selection.mode === 'explicit'
      ? selection.language
      : (this.lastStreamLanguage && candidates.includes(this.lastStreamLanguage)
        ? this.lastStreamLanguage
        : (candidates[0] ?? selection.language))
    const initialPack = packForLanguage(initialLanguage)
    if (this.worker && this.worker.packId !== initialPack.model.id) await this.stop()
    if (!this.worker) await this.start(signal, initialPack)
    else if (this.state.phase !== 'ready') this.publish({ phase: 'ready' })
    const packs = {}
    for (const language of candidates) {
      const pack = packForLanguage(language)
      const paths = resolveAssetPaths(this.store.dataRoot, language)
      packs[language] = {
        packId: pack.model.id,
        runtimeCode: pack.runtimeCode,
        modelPath: paths.modelPath,
        vadPath: paths.vadPath,
        paragraphPath: paths.paragraphPath,
      }
    }
    const shared = resolveSharedPaths(this.store.dataRoot)
    const id = randomUUID()
    const maxDurationSeconds = Math.max(1, Math.min(300, Number(options.maxDurationSeconds) || 120))
    clearTimeout(this.idleTimer)
    let started
    try {
      started = await this.request({
        type: 'stream_start',
        streamId: id,
        language: initialLanguage,
        packs,
        candidates: selection.mode === 'auto' ? candidates : [],
        tinylidPath: selection.mode === 'auto' ? shared.tinylidPath : undefined,
        vadPath: shared.vadPath,
        maxDurationSeconds,
        segmentPauseMs: this.config.segmentPauseMs ?? 1500,
      }, signal)
    } catch (error) {
      this.scheduleIdle()
      throw error
    }
    const stream = {
      id,
      owner: options.owner,
      selection,
      language: started.language,
      startedAt: Date.now(),
      lastUsedAt: Date.now(),
      maxDurationSeconds,
      expiry: undefined,
    }
    stream.expiry = setTimeout(() => {
      if (this.stream?.id === id) void this.streamCancel(id).catch(() => undefined)
    }, (maxDurationSeconds + 15) * 1000)
    stream.expiry.unref?.()
    this.stream = stream
    this.lastStreamLanguage = started.language
    return {
      id,
      language: started.language,
      candidates: started.candidates,
      maxDurationSeconds,
      wasmMemoryBytes: started.wasmMemoryBytes,
    }
  }

  async streamPush(id, audio) {
    const current = this.stream
    if (!current || current.id !== id) throw new Error('TinyASR streaming session is not active')
    current.lastUsedAt = Date.now()
    clearTimeout(this.idleTimer)
    const result = await this.request({ type: 'stream_push', streamId: id, audio }, this.lifetime.signal)
    current.language = result.language
    this.lastStreamLanguage = result.language
    return result
  }

  async streamFinish(id) {
    const current = this.stream
    if (!current || current.id !== id) throw new Error('TinyASR streaming session is not active')
    clearTimeout(this.idleTimer)
    try {
      const result = await this.request({ type: 'stream_finish', streamId: id }, this.lifetime.signal)
      this.lastStreamLanguage = result.language
      return result
    } finally {
      clearTimeout(current.expiry)
      if (this.stream === current) this.stream = undefined
      this.scheduleIdle()
    }
  }

  async streamCancel(id) {
    const current = this.stream
    if (!current || current.id !== id) return false
    clearTimeout(current.expiry)
    this.stream = undefined
    try {
      await this.request({ type: 'stream_cancel', streamId: id }, this.lifetime.signal)
    } catch {
      // The worker may already be gone; the caller is cancelling and needs no secondary failure.
    }
    this.scheduleIdle()
    return true
  }

  async start(signal, pack) {
    this.publish({ phase: 'loading', startedAt: Date.now() })
    const state = {
      worker: new Worker(new URL('./worker.js', import.meta.url), {
        workerData: {
          wasmPath: this.config.wasmPath,
          relaxedWasmPath: this.config.relaxedWasmPath,
        },
        execArgv: [],
      }),
      packId: pack.model.id,
      pending: new Map(),
      nextId: 1,
      closed: false,
    }
    this.worker = state
    state.worker.on('message', (message) => {
      const waiting = state.pending.get(message.id)
      if (!waiting) return
      state.pending.delete(message.id)
      if (message.ok) waiting.resolve(message.result)
      else waiting.reject(new Error(message.error))
    })
    const fail = (error) => {
      state.closed = true
      for (const waiting of state.pending.values()) waiting.reject(error)
      state.pending.clear()
      if (this.worker === state) {
        this.worker = undefined
        if (this.state.phase !== 'failed') this.publish({ phase: 'standby' })
      }
    }
    state.worker.on('error', (error) => fail(error instanceof Error ? error : new Error(String(error))))
    state.worker.on('exit', (code) => {
      if (!state.closed) fail(new Error(`TinyASR worker exited with code ${code}`))
    })
    try {
      const paths = resolveAssetPaths(this.store.dataRoot, pack.code)
      await this.request({
        type: 'load',
        packId: pack.model.id,
        modelPath: paths.modelPath,
        vadPath: paths.vadPath,
        paragraphPath: paths.paragraphPath,
      }, AbortSignal.any([signal, AbortSignal.timeout(this.config.prepareTimeoutMs)]))
      this.publish({ phase: 'ready' })
      this.scheduleIdle()
    } catch (error) {
      await this.stop()
      throw error
    }
  }

  request(message, signal) {
    const state = this.worker
    if (!state || state.closed) return Promise.reject(new Error('TinyASR worker is not running'))
    if (signal.aborted) return Promise.reject(signal.reason ?? new Error('Cancelled'))
    clearTimeout(this.idleTimer)
    this.idleTimer = undefined
    const id = state.nextId++
    return new Promise((resolve, reject) => {
      const abort = () => {
        state.pending.delete(id)
        reject(signal.reason ?? new Error('Cancelled'))
      }
      signal.addEventListener('abort', abort, { once: true })
      state.pending.set(id, {
        resolve: (value) => { signal.removeEventListener('abort', abort); resolve(value) },
        reject: (error) => { signal.removeEventListener('abort', abort); reject(error) },
      })
      state.worker.postMessage({ ...message, id })
    })
  }

  async stop() {
    clearTimeout(this.idleTimer)
    this.idleTimer = undefined
    if (this.stream) {
      clearTimeout(this.stream.expiry)
      this.stream = undefined
    }
    const state = this.worker
    if (!state) return
    state.closed = true
    this.worker = undefined
    const stopped = new Error('TinyASR worker stopped')
    for (const waiting of state.pending.values()) waiting.reject(stopped)
    state.pending.clear()
    try { await state.worker.terminate() } catch { /* already gone */ }
    if (!this.lifetime.signal.aborted && ['ready', 'loading', 'waking'].includes(this.state.phase)) {
      this.publish({ phase: 'standby' })
    }
  }

  async dispose() {
    this.lifetime.abort(new Error('TinyASR provider disposed'))
    clearTimeout(this.idleTimer)
    if (this.stream) {
      clearTimeout(this.stream.expiry)
      this.stream = undefined
    }
    try {
      await this.tail
      await this.preparing?.settled
      await this.stop()
    } finally {
      this.listeners.clear()
    }
  }
}

const SUPPORTED_LANGUAGES_SET = Object.fromEntries(SUPPORTED_LANGUAGES.map((code) => [code, true]))
