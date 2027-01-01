window.__ModuleLoader__.load({
  id: '@tanzim5/dsh-tinyasr-voice',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React
    const PROVIDER_ID = 'tinyasr-local'
    const LANGUAGE_NAMES = {
  "en": "English",
  "ru": "Русский",
  "uk": "Українська",
  "es": "Español",
  "it": "Italiano",
  "pt": "Português",
  "uz": "Oʻzbekcha",
  "fa": "فارسی",
  "km": "ខ្មែរ",
  "ar": "العربية",
  "id": "Bahasa Indonesia",
  "ms": "Bahasa Melayu",
  "fr": "Français",
  "de": "Deutsch",
  "zh": "中文",
  "tr": "Türkçe",
  "az": "Azərbaycan dili",
  "hi": "हिन्दी",
  "mr": "मराठी",
  "ur": "اردو",
  "pl": "Polski",
  "cs": "Čeština",
  "sk": "Slovenčina",
  "bg": "Български",
  "sr": "Српски",
  "sr_latn": "Serbian (Latin)",
  "hr": "Hrvatski",
  "bs": "Bosanski",
  "sl": "Slovenščina",
  "mk": "Македонски",
  "gu": "ગુજરાતી",
  "bn": "বাংলা",
  "pa": "ਪੰਜਾਬੀ",
  "si": "සිංහල",
  "or": "ଓଡ଼ିଆ",
  "as": "অসমীয়া",
  "ta": "தமிழ்",
  "te": "తెలుగు",
  "kn": "ಕನ್ನಡ",
  "ml": "മലയാളം",
  "hu": "Magyar",
  "fi": "Suomi",
  "et": "Eesti",
  "ro": "Română",
  "sq": "Shqip",
  "el": "Ελληνικά",
  "ka": "ქართული",
  "hy": "Հայերեն",
  "yue": "廣東話",
  "lt": "Lietuvių",
  "lv": "Latviešu",
  "ku": "Kurdî",
  "kmr": "Kurmancî",
  "ckb": "کوردیی ناوەندی",
  "tt": "Татарча",
  "ba": "Башҡортса",
  "mn": "Монгол",
  "tg": "Тоҷикӣ",
  "tk": "Türkmençe",
  "am": "አማርኛ",
  "be": "Беларуская",
  "zh-Hans": "Chinese (Simplified)",
  "zh-Hant": "Chinese (Traditional)",
  "sr-Cyrl": "Serbian (Cyrillic)",
  "uz-Latn": "Uzbek (Latin)",
  "uz-Cyrl": "Uzbek (Cyrillic)",
  "uz-Latin-Russian": "Uzbek (Mixed)",
  "ja-Hira": "Japanese (Hiragana)",
  "ja-Kana": "Japanese (Katakana)",
  "hi-Deva": "Hindi (Devanagari)",
  "mr-Deva": "Marathi (Devanagari)",
  "ar-EG": "Arabic (Egyptian)",
  "ar-Levantine": "Arabic (Levantine)",
  "ar-Gulf": "Arabic (Gulf)",
  "ar-IQ": "Arabic (Iraqi)",
  "ar-MA": "Arabic (Moroccan)",
  "ar-DZ": "Arabic (Algerian)",
  "ar-TN": "Arabic (Tunisian)",
  "ar-LY": "Arabic (Libyan)",
  "ar-SD": "Arabic (Sudanese)",
  "ar-YE": "Arabic (Yemeni)",
  "ar-MR": "Arabic (Mauritanian)",
  "ko": "Korean",
  "vi": "Vietnamese",
  "nl": "Dutch",
  "sv": "Swedish",
  "no-Bokmål": "Norwegian (Bokmål)",
  "no-Nynorsk": "Norwegian (Nynorsk)",
  "da": "Danish",
  "is": "Icelandic",
  "af": "Afrikaans",
  "ja": "Japanese",
  "he": "Hebrew",
  "kk": "Kazakh",
  "ky": "Kyrgyz",
  "th": "Thai",
  "lo": "Lao",
  "my": "Burmese",
  "ku-Kurmanji": "Kurdish (Kurmanji)",
  "ku-Sorani": "Kurdish (Sorani)"
}
    const NS = 'tinyasr-voice'
    const DEFAULT_AUTO_FINISH_SECONDS = 6
    const MIN_AUTO_FINISH_SECONDS = 2
    const MAX_AUTO_FINISH_SECONDS = 120
    const DEFAULT_AUTO_LANGUAGES = ['en', 'bn']
    const DEFAULT_RECORDING_INDICATOR = 'waveform'
    const STRINGS = {
      loadingCatalog: 'Loading TinyASR...',
      catalogUnavailableAria: 'TinyASR unavailable. Click to retry.',
      catalogUnavailableTitle: 'TinyASR is unavailable: {message}. Click to retry.',
      retryCatalog: 'Retry',
      languageButtonTitle: 'TinyASR language: {language}. {status} Click to change.',
      languageButtonAria: 'Change TinyASR language. Currently {language}. {status}',
      micTitle: 'Dictate locally with TinyASR. {status} It keeps recording when you switch apps.',
      micAria: 'Dictate locally with TinyASR. {status}',
      brand: 'TinyASR',
      close: 'Close',
      cancel: 'Cancel',
      cancelRecordingAria: 'Cancel TinyASR recording',
      closeLanguageAria: 'Close TinyASR language settings',
      closeMessageAria: 'Close TinyASR message',
      record: 'Record',
      stop: 'Stop',
      stopAria: 'Stop and transcribe',
      stopTitle: 'Stop and transcribe locally',
      insert: 'Insert',
      recordAgain: 'Record again',
      languageSelectAria: 'TinyASR recognition language',
      languageLabel: 'Recognition language',
      connecting: 'Connecting to TinyASR...',
      checking: 'Checking TinyASR files...',
      loading: 'Loading TinyASR...',
      cancelling: 'Cancelling TinyASR setup...',
      downloading: 'Downloading {resource}',
      downloadingPercent: 'Downloading {resource} {percent}%',
      setupFailed: 'TinyASR setup failed: {message}',
      unprepared: 'Model downloads on first use',
      cancelled: 'Setup cancelled',
      ready: 'Ready on this device',
      loaded: 'Loaded on this device',
      requesting: 'Starting the microphone...',
      listeningSwitch: 'Listening... you can switch apps',
      listeningWithError: 'Listening... you can switch apps · {message}',
      transcribingLocal: 'TinyASR is transcribing on this device...',
      transcribingWithStatus: 'TinyASR: {status}',
      timer: '{elapsed}',
      timerTitle: 'Recording time {elapsed}. Recording has no fixed time limit.',
      noSpeech: 'No speech recognized. Try speaking a little closer to the microphone.',
      conflict: 'Your draft changed. The transcript is preserved — insert it at the current cursor.',
      languageChangeFailed: 'Could not change language: {message}',
      notRegistered: 'TinyASR is not registered. Enable "TinyASR local voice" in Plugins and try again.',
      recordingUnavailable: 'Recording is not available in this window.',
      permissionDenied: 'Microphone permission was denied. Allow microphone access and try again.',
      deviceMissing: 'No microphone was found. Connect one and try again.',
      microphoneInterrupted: 'The microphone stopped unexpectedly. Check that it is connected and try again.',
      noAudio: 'No audio was captured. Try again.',
      modelFallback: 'TinyASR model',
      unknownError: 'unknown error',
      requestFailed: 'TinyASR request failed',
      catalogUnavailable: 'TinyASR is unavailable: {message}',
      cancelStartingAria: 'Cancel starting TinyASR',
      cancelTranscribingAria: 'Cancel TinyASR transcription',
      languageAuto: 'Auto (multilingual)',
      autoBadge: 'AUTO',
      liveTranscript: 'Live transcript',
      liveListening: 'Listening...',
      liveTranscribing: 'Finishing on this device...',
      livePanelAria: 'TinyASR live transcript',
      streamFailed: 'TinyASR streaming request failed ({status})',
      streamingUnsupported: 'Real-time streaming is unavailable in this window.',
      microphoneNoSound: 'No sound was detected from the microphone. Check that it is not muted.',
      settingsTitle: 'TinyASR settings',
      autoFinishLabel: 'Auto-finish after silence',
      autoFinishHint: 'Seconds without new transcript text before TinyASR stops and inserts the text automatically. Use 0 to turn this off.',
      secondsSuffix: 'seconds',
      recordingIndicatorLabel: 'Recording indicator',
      recordingIndicatorAria: 'TinyASR recording indicator style',
      indicatorWaveform: 'Voice waveform',
      indicatorDot: 'Pulse dot',
      indicatorOff: 'Hidden',
      recordingIndicatorHint: 'The waveform reacts to your microphone level while listening. Choose a pulse dot or hide the indicator if you prefer.',
      autoLanguagesLabel: 'Auto languages ({count} selected)',
      autoLanguagesAria: 'Languages TinyASR Auto can recognize',
      autoLanguagesHint: 'Selected language packs are downloaded and cached on first use.',
      autoLanguagesOnlyAuto: 'Choose Auto to select several recognition languages. An explicit language uses only its own pack.',
      selectAtLeastOneLanguage: 'Keep at least one language selected for Auto.',
      finishShortcutLabel: 'Finish TinyASR dictation',
      shortcutHint: 'Finish shortcut: assign one to "Finish TinyASR dictation" in DSH Settings → Keyboard shortcuts. No default shortcut is set.',
      settingsSaveFailed: 'Could not save TinyASR settings: {message}',
    }
    const AUDIO_CONTEXT = window.AudioContext || window.webkitAudioContext

    class RecordingError extends Error {
      constructor(kind) {
        super(kind)
        this.kind = kind
      }
    }

    function encodeWave(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2)
      const view = new DataView(bytes.buffer)
      const text = (at, value) => {
        for (let index = 0; index < value.length; index++) bytes[at + index] = value.charCodeAt(index)
      }
      text(0, 'RIFF')
      view.setUint32(4, bytes.length - 8, true)
      text(8, 'WAVE')
      text(12, 'fmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, 16000, true)
      view.setUint32(28, 32000, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, samples.length * 2, true)
      for (let index = 0; index < samples.length; index++) {
        const value = Math.max(-1, Math.min(1, samples[index]))
        view.setInt16(44 + index * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
      }
      return bytes
    }

    function audioBase64(bytes) {
      let text = ''
      for (let index = 0; index < bytes.length; index += 8192) {
        text += String.fromCharCode(...bytes.subarray(index, index + 8192))
      }
      return btoa(text)
    }

    class Recording {
      constructor() {
        this.lifetime = new AbortController()
        this.disposal = undefined
        this.stream = undefined
        this.context = undefined
        this.recorder = undefined
        this.analyser = undefined
        this.samples = new Float32Array(512)
        this.chunks = []
        this.active = false
        this.raw = true
        this.peak = 0
        this.monitor = undefined
        this.silenceTimer = undefined
        this.restartPromise = undefined
        this.onError = undefined
      }

      async open(raw) {
        if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') throw new RecordingError('unavailable')
        let stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: raw
              ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
              : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          })
        } catch (error) {
          if (error instanceof DOMException) {
            if (error.name === 'NotAllowedError' || error.name === 'SecurityError') throw new RecordingError('permission')
            if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') throw new RecordingError('deviceMissing')
          }
          throw error
        }
        if (this.lifetime.signal.aborted) {
          stream.getTracks().forEach((track) => track.stop())
          throw new RecordingError('cancelled')
        }
        this.stream = stream
        this.raw = raw
        this.peak = 0
        this.attempt = new AbortController()
        try {
          this.context = new AUDIO_CONTEXT()
          if (this.context.state === 'suspended') await this.context.resume().catch(() => undefined)
          this.analyser = this.context.createAnalyser()
          this.analyser.fftSize = this.samples.length
          this.context.createMediaStreamSource(stream).connect(this.analyser)
          for (const track of stream.getTracks()) {
            track.addEventListener('ended', () => this.interrupted(), { signal: this.attempt.signal })
          }
          this.chunks = []
          const recorder = new MediaRecorder(stream)
          recorder.ondataavailable = (event) => {
            if (this.recorder === recorder && !this.lifetime.signal.aborted && event.data.size > 0) this.chunks.push(event.data)
          }
          recorder.onerror = () => {
            if (this.recorder === recorder) this.interrupted()
          }
          this.recorder = recorder
          recorder.start()
        } catch (error) {
          await this.releaseMedia()
          throw error
        }
      }

      async start(onError) {
        this.onError = onError
        this.active = true
        await this.open(true)
        this.monitor = setInterval(() => this.samplePeak(), 150)
        this.silenceTimer = setTimeout(() => {
          if (this.active && this.raw && (this.peak || 0) < 0.001) {
            this.restartPromise = (async () => {
              try {
                await this.releaseMedia()
                if (!this.active || this.lifetime.signal.aborted) return
                await this.open(false)
              } catch {
                this.interrupted()
              }
            })().finally(() => { this.restartPromise = undefined })
          }
        }, 2200)
      }

      samplePeak() {
        if (!this.analyser || this.lifetime.signal.aborted) return
        this.analyser.getFloatTimeDomainData(this.samples)
        for (const sample of this.samples) this.peak = Math.max(this.peak, Math.abs(sample))
      }

      interrupted() {
        if (this.lifetime.signal.aborted || !this.active) return
        this.active = false
        void this.releaseMedia()
        try { this.onError?.(new RecordingError('interrupted')) } catch { /* component owns the feedback */ }
      }

      async releaseMedia() {
        clearInterval(this.monitor)
        clearTimeout(this.silenceTimer)
        this.monitor = undefined
        this.silenceTimer = undefined
        this.attempt?.abort()
        this.attempt = undefined
        const recorder = this.recorder
        this.recorder = undefined
        if (recorder && recorder.state !== 'inactive') {
          try { recorder.stop() } catch { /* already stopped */ }
        }
        this.stream?.getTracks().forEach((track) => track.stop())
        this.stream = undefined
        const context = this.context
        this.context = undefined
        this.analyser = undefined
        this.chunks = []
        if (context && context.state !== 'closed') await context.close().catch(() => undefined)
      }

      async stop(maxDurationSeconds) {
        if (this.restartPromise) await this.restartPromise
        const recorder = this.recorder
        const context = this.context
        if (!recorder || !context || recorder.state !== 'recording') {
          await this.dispose()
          throw new RecordingError('empty')
        }
        this.active = false
        try {
          const blob = await new Promise((resolve, reject) => {
            recorder.onstop = () => resolve(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }))
            recorder.onerror = () => reject(new RecordingError('empty'))
            try { recorder.stop() } catch { reject(new RecordingError('empty')) }
          })
          if (this.lifetime.signal.aborted) throw new RecordingError('cancelled')
          if (blob.size === 0) throw new RecordingError('empty')
          const decoded = await context.decodeAudioData(await blob.arrayBuffer())
          if (this.lifetime.signal.aborted) throw new RecordingError('cancelled')
          const seconds = Math.max(0, Math.min(decoded.duration, maxDurationSeconds))
          const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(seconds * 16000)), 16000)
          const source = offline.createBufferSource()
          source.buffer = decoded
          source.connect(offline.destination)
          source.start()
          const rendered = await offline.startRendering()
          if (this.lifetime.signal.aborted) throw new RecordingError('cancelled')
          return encodeWave(rendered.getChannelData(0))
        } finally {
          await this.dispose()
        }
      }

      dispose() {
        if (!this.disposal) {
          this.disposal = (async () => {
            this.active = false
            this.lifetime.abort(new RecordingError('cancelled'))
            await this.releaseMedia()
          })()
        }
        return this.disposal
      }
    }

    const WORKLET_SOURCE = `
class TvCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / 16000
    this.position = 0
    this.previous = 0
    this.previousOut = 0
    this.pending = []
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (!channel) return true
    const length = channel.length
    const filtered = new Float32Array(length)
    for (let i = 0; i < length; i++) {
      const a = i > 0 ? channel[i - 1] : this.previous
      const b = channel[i]
      const c = i + 1 < length ? channel[i + 1] : channel[i]
      filtered[i] = this.ratio >= 2 ? (a + b + c) / 3 : b
    }
    let position = this.position
    while (position < length - 1) {
      const index = Math.floor(position)
      const fraction = position - index
      const a = index < 0 ? this.previousOut : filtered[index]
      this.pending.push(a + (filtered[index + 1] - a) * fraction)
      position += this.ratio
    }
    this.position = position - length
    this.previous = channel[length - 1]
    this.previousOut = filtered[length - 1]
    while (this.pending.length >= 640) {
      const output = Float32Array.from(this.pending.slice(0, 640))
      this.pending.splice(0, 640)
      this.port.postMessage(output)
    }
    return true
  }
}
registerProcessor('tinyasr-capture', TvCaptureProcessor)
`

    class StreamingCapture {
      constructor() {
        this.lifetime = new AbortController()
        this.disposal = undefined
        this.stream = undefined
        this.context = undefined
        this.source = undefined
        this.node = undefined
        this.sink = undefined
        this.workletUrl = undefined
        this.active = false
        this.raw = true
        this.peak = 0
        this.heard = 0
        this.level = 0
        this.restarting = false
        this.onChunk = undefined
        this.onError = undefined
      }

      async start(onChunk, onError) {
        this.onChunk = onChunk
        this.onError = onError
        this.active = true
        this.peak = 0
        this.heard = 0
        this.level = 0
        await this.open(true)
      }

      async open(raw) {
        if (!navigator.mediaDevices || !AUDIO_CONTEXT) throw new RecordingError('unavailable')
        let stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: raw
              ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
              : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          })
        } catch (error) {
          if (error instanceof DOMException) {
            if (error.name === 'NotAllowedError' || error.name === 'SecurityError') throw new RecordingError('permission')
            if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') throw new RecordingError('deviceMissing')
          }
          throw error
        }
        if (this.lifetime.signal.aborted) {
          stream.getTracks().forEach((track) => track.stop())
          throw new RecordingError('cancelled')
        }
        this.stream = stream
        this.raw = raw
        this.peak = 0
        this.heard = 0
        this.level = 0
        try {
          const context = new AUDIO_CONTEXT()
          this.context = context
          if (context.state === 'suspended') await context.resume().catch(() => undefined)
          if (!context.audioWorklet || typeof context.audioWorklet.addModule !== 'function' || typeof AudioWorkletNode !== 'function') {
            throw new RecordingError('unavailable')
          }
          if (!this.workletUrl) {
            this.workletUrl = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'text/javascript' }))
          }
          await context.audioWorklet.addModule(this.workletUrl)
          const source = context.createMediaStreamSource(stream)
          const node = new AudioWorkletNode(context, 'tinyasr-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] })
          node.port.onmessage = (event) => {
            if (this.active && !this.lifetime.signal.aborted && event.data instanceof Float32Array) this.emit(event.data)
          }
          const sink = context.createGain()
          sink.gain.value = 0
          source.connect(node)
          node.connect(sink)
          sink.connect(context.destination)
          this.source = source
          this.node = node
          this.sink = sink
          for (const track of stream.getTracks()) {
            track.addEventListener('ended', () => this.interrupted(), { signal: this.lifetime.signal })
          }
        } catch (error) {
          await this.releaseMedia()
          throw error
        }
      }

      emit(chunk) {
        if (!this.active || this.lifetime.signal.aborted) return
        let sumSquares = 0
        for (const value of chunk) {
          const magnitude = Math.abs(value)
          if (magnitude > this.peak) this.peak = magnitude
          sumSquares += value * value
        }
        this.level = chunk.length > 0 ? Math.sqrt(sumSquares / chunk.length) : 0
        this.heard += chunk.length
        if (this.raw && this.heard >= 2.2 * 16000 && this.peak < 0.001 && !this.restarting) {
          this.restarting = true
          this.restart().finally(() => { this.restarting = false })
        }
        this.onChunk?.(chunk)
      }

      async restart() {
        const oldNode = this.node
        const oldStream = this.stream
        const oldContext = this.context
        this.node = undefined
        this.source = undefined
        this.sink = undefined
        this.stream = undefined
        this.context = undefined
        if (oldNode?.port) oldNode.port.onmessage = null
        try { oldNode?.disconnect?.() } catch { /* already disconnected */ }
        oldStream?.getTracks().forEach((track) => track.stop())
        if (oldContext && oldContext.state !== 'closed') await oldContext.close().catch(() => undefined)
        if (!this.active || this.lifetime.signal.aborted) return
        try {
          await this.open(false)
        } catch {
          this.interrupted()
        }
      }

      interrupted() {
        if (this.lifetime.signal.aborted || !this.active) return
        this.active = false
        void this.releaseMedia()
        try { this.onError?.(new RecordingError('interrupted')) } catch { /* component owns the feedback */ }
      }

      async releaseMedia() {
        this.active = false
        this.level = 0
        const node = this.node
        this.node = undefined
        this.source = undefined
        this.sink = undefined
        if (node?.port) node.port.onmessage = null
        try { node?.disconnect?.() } catch { /* already disconnected */ }
        this.stream?.getTracks().forEach((track) => track.stop())
        this.stream = undefined
        const context = this.context
        this.context = undefined
        if (context && context.state !== 'closed') await context.close().catch(() => undefined)
      }

      async stop() {
        this.active = false
        this.level = 0
        await this.releaseMedia()
      }

      dispose() {
        if (!this.disposal) {
          this.disposal = (async () => {
            this.active = false
            this.lifetime.abort(new RecordingError('cancelled'))
            await this.releaseMedia()
            if (this.workletUrl) {
              try { URL.revokeObjectURL(this.workletUrl) } catch { /* already revoked */ }
              this.workletUrl = undefined
            }
          })()
        }
        return this.disposal
      }
    }

    async function readStreamJson(response, t = fallbackTranslate) {
      let data
      try { data = await response.json() } catch { data = undefined }
      if (!response.ok) {
        throw new Error(data && typeof data.error === 'string' ? data.error : t('streamFailed', { status: response.status }))
      }
      return data
    }

    function cancelHostStream(id) {
      if (!id) return
      try {
        void fetch(`/tinyasr-voice/stream/cancel?id=${encodeURIComponent(id)}`, {
          method: 'POST',
          credentials: 'same-origin',
          keepalive: true,
        }).catch(() => undefined)
      } catch { /* best-effort cleanup */ }
    }

    async function unwrapRemote(value, t = fallbackTranslate) {
      const result = await value
      if (result && typeof result === 'object' && Object.hasOwn(result, 'ok')) {
        if (result.ok) return result.value
        throw new Error(result.error?.message || t('requestFailed'))
      }
      return result
    }

    function errorText(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function fallbackTranslate(key, params) {
      const template = STRINGS[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
    }

    function recordingError(error, t) {
      if (error instanceof RecordingError) {
        if (error.kind === 'permission') return t('permissionDenied')
        if (error.kind === 'unavailable') return t('recordingUnavailable')
        if (error.kind === 'deviceMissing') return t('deviceMissing')
        if (error.kind === 'interrupted') return t('microphoneInterrupted')
        if (error.kind === 'empty') return t('noAudio')
      }
      return errorText(error)
    }

    function languageBadge(code, t = fallbackTranslate) {
      if (code === 'auto') return t('autoBadge')
      const base = code.split(/[-_]/)[0]
      return base.slice(0, 2).toUpperCase()
    }

    function formatTime(seconds) {
      const minutes = Math.floor(seconds / 60)
      return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
    }

    function normalizeAutoFinishSeconds(value, fallback = DEFAULT_AUTO_FINISH_SECONDS) {
      const seconds = Number(value)
      if (!Number.isFinite(seconds)) return fallback
      if (seconds <= 0) return 0
      return Math.max(MIN_AUTO_FINISH_SECONDS, Math.min(MAX_AUTO_FINISH_SECONDS, Math.round(seconds)))
    }

    function normalizeAutoLanguages(value, fallback = DEFAULT_AUTO_LANGUAGES) {
      if (!Array.isArray(value)) return [...fallback]
      const languages = [...new Set(value.filter((code) => typeof code === 'string' && code.length > 0 && code !== 'auto'))]
      return languages.length > 0 ? languages : [...fallback]
    }

    function normalizeRecordingIndicator(value, fallback = DEFAULT_RECORDING_INDICATOR) {
      return value === 'waveform' || value === 'dot' || value === 'off' ? value : fallback
    }

    function prepBusy(preparation) {
      return preparation && ['checking', 'downloading', 'loading', 'waking', 'cancelling'].includes(preparation.phase)
    }

    function prepSummary(preparation, t) {
      if (!preparation) return t('connecting')
      if (preparation.phase === 'downloading') {
        const percent = preparation.totalBytes
          ? Math.max(0, Math.min(100, Math.round((preparation.completedBytes / preparation.totalBytes) * 100)))
          : null
        const resource = preparation.resource || t('modelFallback')
        return percent === null
          ? t('downloading', { resource })
          : t('downloadingPercent', { resource, percent })
      }
      if (preparation.phase === 'checking') return t('checking')
      if (preparation.phase === 'loading' || preparation.phase === 'waking') return t('loading')
      if (preparation.phase === 'cancelling') return t('cancelling')
      if (preparation.phase === 'failed') return t('setupFailed', { message: preparation.message || t('unknownError') })
      if (preparation.phase === 'unprepared') return t('unprepared')
      if (preparation.phase === 'cancelled') return t('cancelled')
      if (preparation.phase === 'ready') return t('loaded')
      if (preparation.phase === 'standby') return t('ready')
      return ''
    }

    function MicIcon({ size = 18 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('rect', { x: 9, y: 3, width: 6, height: 11, rx: 3 }),
      h('path', { d: 'M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8' }))
    }

    function CloseIcon() {
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': true,
      }, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
    }

    function StopIcon() {
      return h('svg', { className: 'tv-stop-icon', width: 11, height: 11, viewBox: '0 0 24 24', 'aria-hidden': true },
        h('rect', { x: 7, y: 7, width: 10, height: 10, rx: 2.6, fill: 'currentColor' }))
    }

    function AudioWaveform({ activeRef }) {
      const barsRef = useRef([])
      const smoothedRef = useRef(0)
      const phaseRef = useRef(0)
      useEffect(() => {
        const reducedMotion = typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const schedule = typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame
          : (callback) => setTimeout(() => callback(Date.now()), 33)
        const cancel = typeof cancelAnimationFrame === 'function'
          ? cancelAnimationFrame
          : clearTimeout
        let frame
        let previous = performance.now()
        const tick = (now) => {
          const elapsed = Math.min(0.05, Math.max(0.001, (now - previous) / 1000))
          previous = now
          const rawLevel = Math.max(0, Math.min(1, Number(activeRef.current?.capture?.level) || 0))
          const target = Math.min(1, Math.sqrt(rawLevel * 6))
          smoothedRef.current += (target - smoothedRef.current) * (target > smoothedRef.current ? 0.45 : 0.12)
          phaseRef.current += elapsed * (2.2 + smoothedRef.current * 4.8)
          const bars = barsRef.current
          for (let index = 0; index < bars.length; index++) {
            const bar = bars[index]
            if (!bar) continue
            const center = 1 - Math.abs((index / Math.max(1, bars.length - 1)) * 2 - 1)
            const wobble = reducedMotion
              ? 0.78
              : 0.55 + 0.45 * Math.sin(phaseRef.current * (0.85 + index * 0.13) + index * 1.17 + Math.sin(phaseRef.current * 0.37 + index))
            const level = 0.16 + smoothedRef.current * 0.84 * wobble * (0.42 + 0.58 * center)
            bar.style.transform = `scaleY(${Math.max(0.14, Math.min(1, level)).toFixed(3)})`
            bar.style.opacity = (0.45 + smoothedRef.current * 0.55).toFixed(3)
          }
          frame = schedule(tick)
        }
        frame = schedule(tick)
        return () => cancel(frame)
      }, [activeRef])
      return h('span', { className: 'tv-wave', 'aria-hidden': true },
        Array.from({ length: 5 }, (_, index) => h('span', {
          key: index,
          className: 'tv-wave-bar',
          ref: (element) => { barsRef.current[index] = element },
        })))
    }

    function ChevronIcon() {
      return h('svg', {
        width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, h('path', { d: 'M6 9l6 6 6-6' }))
    }

    const CSS = `
      .tv-idle { display: inline-flex; align-items: center; gap: 2px; position: relative; }
      .tv-button { appearance: none; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); border-radius: 8px; min-width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 0 4px; font: inherit; font-size: 11px; font-weight: 600; letter-spacing: .02em; }
      .tv-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
      .tv-button:disabled { opacity: .45; cursor: default; }
      .tv-button:focus-visible, .tv-icon-btn:focus-visible, .tv-primary-btn:focus-visible, .tv-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .tv-mic-anchor { position: relative; display: inline-flex; }
      .tv-dot { position: absolute; right: 4px; bottom: 3px; width: 6px; height: 6px; border-radius: 50%; border: 1.5px solid var(--dsw-alias-bg-layer-1); box-sizing: content-box; pointer-events: none; }
      .tv-dot-ready { background: var(--dsw-alias-state-success-primary); }
      .tv-dot-wait { background: var(--dsw-alias-state-warn-primary); }
      .tv-dot-error { background: var(--dsw-alias-state-error-primary); }
      .tv-row { display: flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; flex-wrap: wrap; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
      .tv-setup { display: flex; flex-direction: column; gap: 6px; width: min(540px, calc(100vw - 48px)); max-width: 100%; min-width: 0; }
      .tv-settings { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.45; }
      .tv-setting-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .tv-setting-label { font-weight: 600; }
      .tv-number { width: 66px; height: 26px; box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l1); border-radius: 7px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; padding: 0 6px; }
      .tv-number:focus-visible, .tv-lang-check input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
      .tv-settings-hint { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.4; }
      .tv-lang-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 4px 10px; max-height: 132px; overflow: auto; padding: 3px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); }
      .tv-lang-check { display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 12px; }
      .tv-lang-check span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .tv-lang-check input { margin: 0; flex: 0 0 auto; }
      .tv-brand { font-size: 12px; font-weight: 600; letter-spacing: .01em; color: var(--dsw-alias-label-primary); }
      .tv-icon-btn { appearance: none; border: 0; background: transparent; width: 28px; height: 28px; min-width: 28px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-secondary); cursor: pointer; padding: 0; }
      .tv-icon-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
      .tv-icon-btn:disabled { opacity: .45; cursor: default; }
      .tv-primary-btn { appearance: none; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border-radius: 8px; height: 28px; padding: 0 10px; display: inline-flex; align-items: center; gap: 5px; font: inherit; font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; }
      .tv-primary-btn:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
      .tv-primary-btn:disabled { opacity: .45; cursor: default; }
      .tv-stop-btn { height: 26px; padding: 0 11px 0 9px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); gap: 6px; font-weight: 600; letter-spacing: .01em; box-shadow: 0 1px 2px rgba(0,0,0,.16); transition: background-color .16s ease, border-color .16s ease, box-shadow .16s ease, transform .12s ease; }
      .tv-stop-btn .tv-stop-icon { color: var(--dsw-alias-state-error-primary); flex: 0 0 auto; }
      .tv-stop-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, var(--dsw-alias-bg-layer-2)); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 48%, var(--dsw-alias-border-l1)); box-shadow: 0 2px 8px color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent); }
      .tv-stop-btn:active:not(:disabled) { transform: scale(.97); }
      .tv-select { height: 28px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; padding: 0 6px; max-width: 190px; min-width: 92px; }
      .tv-status { min-width: 0; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .tv-status-error { color: var(--dsw-alias-state-error-primary); max-width: min(360px, 70vw); white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
      .tv-retry { color: var(--dsw-alias-state-error-primary); padding: 0 8px; gap: 4px; }
      .tv-glyph { font-size: 10px; font-weight: 700; line-height: 1; margin-left: 1px; }
      .tv-pulse { width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-state-error-primary); animation: tv-pulse 1.2s ease-in-out infinite; flex: 0 0 auto; }
      .tv-wave { display: inline-flex; align-items: center; justify-content: center; gap: 2.5px; width: 24px; height: 18px; padding: 0 1px; flex: 0 0 auto; box-sizing: border-box; }
      .tv-wave-bar { display: block; width: 2.5px; height: 16px; border-radius: 999px; background: var(--dsw-alias-brand-primary); transform-origin: center; transform: scaleY(.18); opacity: .5; will-change: transform, opacity; }
      .tv-spinner { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); animation: tv-spin .8s linear infinite; flex: 0 0 auto; box-sizing: border-box; }
      .tv-timer { font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary); font-size: 12px; white-space: nowrap; }
      .tv-live-panel { position: fixed; z-index: 1000; box-sizing: border-box; width: min(460px, calc(100vw - 24px)); max-height: 190px; overflow: hidden auto; padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1)); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 92%, var(--dsw-alias-brand-primary) 8%); color: var(--dsw-alias-label-primary); box-shadow: 0 12px 32px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.04); backdrop-filter: blur(14px) saturate(1.15); font-size: 13px; line-height: 1.55; }
      .tv-live-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; letter-spacing: .035em; text-transform: uppercase; margin-bottom: 7px; }
      .tv-live-lang { color: var(--dsw-alias-brand-primary); font-weight: 600; text-align: right; text-transform: none; letter-spacing: .01em; line-height: 1.35; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, var(--dsw-alias-border-l1)); background: transparent; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent); }
      .tv-live-body { white-space: pre-wrap; overflow-wrap: anywhere; unicode-bidi: plaintext; }
      .tv-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
      @keyframes tv-pulse { 0%, 100% { opacity: .35; transform: scale(.85); } 50% { opacity: 1; transform: scale(1.15); } }
      @keyframes tv-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .tv-pulse, .tv-spinner { animation: none; } .tv-pulse { opacity: 1; } }
    `

    function TinyASRVoice({ inputActions, locked, onActiveChange, speech, t, voiceController }) {
      const tr = typeof t === 'function' ? t : fallbackTranslate
      const [catalog, setCatalog] = useState(null)
      const [catalogError, setCatalogError] = useState('')
      const [phase, setPhase] = useState('idle')
      const [message, setMessage] = useState('')
      const [messageVersion, setMessageVersion] = useState(0)
      const [pending, setPending] = useState('')
      const [elapsed, setElapsed] = useState(0)
      const [setupError, setSetupError] = useState('')
      const [languageSaving, setLanguageSaving] = useState(false)
      const [liveText, setLiveText] = useState('')
      const [liveLanguage, setLiveLanguage] = useState('en')
      const [liveProbability, setLiveProbability] = useState(0)
      const [autoFinishSeconds, setAutoFinishSeconds] = useState(DEFAULT_AUTO_FINISH_SECONDS)
      const [autoLanguages, setAutoLanguages] = useState([...DEFAULT_AUTO_LANGUAGES])
      const [recordingIndicator, setRecordingIndicator] = useState(DEFAULT_RECORDING_INDICATOR)
      const autoFinishSecondsRef = useRef(autoFinishSeconds)
      autoFinishSecondsRef.current = autoFinishSeconds
      const activeRef = useRef(undefined)
      const finishAvailableRef = useRef(false)
      const generation = useRef(0)
      const finishRef = useRef(undefined)
      const polling = useRef(false)
      const aliveRef = useRef(true)
      const previousPhase = useRef(phase)
      const languageButtonRef = useRef(null)
      const setupSelectRef = useRef(null)
      const setupCloseRef = useRef(null)
      const cancelButtonRef = useRef(null)
      const micButtonRef = useRef(null)
      const stopButtonRef = useRef(null)
      const recordAgainButtonRef = useRef(null)
      const livePanelRef = useRef(null)
      const rowRef = useRef(null)
      finishAvailableRef.current = phase === 'recording' && activeRef.current !== undefined && !activeRef.current.finishing

      const refreshCatalog = useCallback(async () => {
        if (polling.current) return
        polling.current = true
        try {
          const next = await unwrapRemote(speech.catalog(), tr)
          if (aliveRef.current) {
            setCatalog(next)
            setCatalogError('')
          }
        } catch (error) {
          if (aliveRef.current) setCatalogError(errorText(error))
          // A later poll retries; an active recording stays alive through transport hiccups.
        } finally {
          polling.current = false
        }
      }, [speech, tr])

      useEffect(() => {
        aliveRef.current = true
        void refreshCatalog()
        const timer = setInterval(() => { void refreshCatalog() }, 700)
        return () => {
          aliveRef.current = false
          clearInterval(timer)
        }
      }, [refreshCatalog])

      useEffect(() => {
        let cancelled = false
        fetch('/tinyasr-voice/preferences', { credentials: 'same-origin' })
          .then((response) => response.ok ? response.json() : undefined)
          .then((preferences) => {
            if (cancelled || !preferences) return
            if (typeof preferences.autoFinishSeconds === 'number') {
              setAutoFinishSeconds(normalizeAutoFinishSeconds(preferences.autoFinishSeconds))
            }
            if (Array.isArray(preferences.autoLanguages)) {
              setAutoLanguages(normalizeAutoLanguages(preferences.autoLanguages))
            }
            if (typeof preferences.recordingIndicator === 'string') {
              setRecordingIndicator(normalizeRecordingIndicator(preferences.recordingIndicator))
            }
          })
          .catch(() => { /* Defaults above remain usable if the local Host is unavailable. */ })
        return () => { cancelled = true }
      }, [])

      useEffect(() => {
        if (!voiceController) return undefined
        const finish = () => {
          if (finishAvailableRef.current) void finishRef.current?.()
        }
        voiceController.finish = finish
        voiceController.available = () => finishAvailableRef.current
        return () => {
          if (voiceController.finish === finish) {
            voiceController.finish = undefined
            voiceController.available = () => false
          }
        }
      }, [voiceController])

      const provider = catalog?.providers.find((item) => item.id === PROVIDER_ID)
      const preparatory = provider?.preparation
      const languages = useMemo(() => {
        const codes = provider?.languages ?? []
        const sorted = codes.filter((code) => code !== 'auto').slice().sort((left, right) => {
          if (left === 'en') return -1
          if (right === 'en') return 1
          return (LANGUAGE_NAMES[left] || left).localeCompare(LANGUAGE_NAMES[right] || right)
        })
        return codes.includes('auto') ? ['auto', ...sorted] : sorted
      }, [provider])
      const autoLanguageOptions = useMemo(() => languages.filter((code) => code !== 'auto'), [languages])
      let currentLanguage = catalog?.selection?.language
      if (!currentLanguage || !languages.includes(currentLanguage)) currentLanguage = languages.includes('auto') ? 'auto' : 'en'
      const currentLabel = currentLanguage === 'auto' ? tr('languageAuto') : (LANGUAGE_NAMES[currentLanguage] || currentLanguage)
      const status = provider ? prepSummary(preparatory, tr) : tr('notRegistered')
      const busyPreparing = prepBusy(preparatory)
      const prepFailed = preparatory?.phase === 'failed'
      const expanded = phase !== 'idle'

      useLayoutEffect(() => {
        onActiveChange?.(expanded)
      }, [expanded, onActiveChange])

      useEffect(() => () => { onActiveChange?.(false) }, [onActiveChange])

      useEffect(() => {
        if (phase !== 'recording') {
          setElapsed(0)
          return undefined
        }
        const started = Date.now()
        setElapsed(0)
        const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 250)
        return () => clearInterval(timer)
      }, [phase])

      useEffect(() => {
        const previous = previousPhase.current
        previousPhase.current = phase
        if (previous === phase) return
        const focus = (ref) => {
          const element = ref.current
          if (!element || element.disabled) return false
          element.focus()
          return true
        }
        if (phase === 'setup') {
          if (!focus(setupSelectRef) && !focus(setupCloseRef)) focus(languageButtonRef)
        } else if (phase === 'recording') {
          focus(stopButtonRef)
        } else if (phase === 'requesting' || phase === 'transcribing') {
          if (!focus(cancelButtonRef)) focus(stopButtonRef)
        } else if (phase === 'feedback') {
          if (!focus(recordAgainButtonRef)) focus(cancelButtonRef)
        } else if (phase === 'idle') {
          if (!focus(micButtonRef)) focus(languageButtonRef)
        }
      }, [phase, locked, catalog])

      useEffect(() => {
        const element = document.createElement('div')
        element.className = 'tv-live-panel'
        element.setAttribute('role', 'region')
        element.setAttribute('aria-label', tr('livePanelAria'))
        element.setAttribute('aria-live', 'off')
        element.style.display = 'none'
        document.body.appendChild(element)
        livePanelRef.current = element
        return () => {
          livePanelRef.current = null
          element.remove()
        }
      }, [tr])

      useEffect(() => {
        const element = livePanelRef.current
        if (!element) return
        const visible = phase === 'recording' || (phase === 'transcribing' && liveText.length > 0)
        if (!visible) {
          element.style.display = 'none'
          return
        }
        const reposition = () => {
          const anchor = cancelButtonRef.current || micButtonRef.current
          const rectangle = anchor?.getBoundingClientRect?.()
          const rowRectangle = rowRef.current?.getBoundingClientRect?.()
          const viewportWidth = window.innerWidth || 0
          const panelWidth = Math.min(460, Math.max(0, viewportWidth - 24))
          const centered = rowRectangle && rowRectangle.width > 0
            ? rowRectangle.left + rowRectangle.width / 2
            : viewportWidth / 2
          const left = Math.min(Math.max(centered - panelWidth / 2, 12), Math.max(12, viewportWidth - panelWidth - 12))
          element.style.left = `${Math.round(left)}px`
          element.style.transform = 'none'
          const top = rowRectangle && rowRectangle.height > 0
            ? rowRectangle.top
            : rectangle?.top
          element.style.bottom = top && window.innerHeight
            ? `${Math.max(8, window.innerHeight - top + 10)}px`
            : '140px'
        }
        reposition()
        element.textContent = ''
        const header = document.createElement('div')
        header.className = 'tv-live-head'
        const title = document.createElement('span')
        title.textContent = tr('liveTranscript')
        const language = document.createElement('span')
        language.className = 'tv-live-lang'
        const languageName = liveLanguage === 'auto' ? tr('languageAuto') : (LANGUAGE_NAMES[liveLanguage] || liveLanguage)
        language.textContent = liveProbability > 0
          ? `${languageName} · ${Math.round(liveProbability * 100)}%`
          : languageName
        header.append(title, language)
        const body = document.createElement('div')
        body.className = 'tv-live-body'
        body.textContent = liveText || (phase === 'transcribing' ? tr('liveTranscribing') : tr('liveListening'))
        element.append(header, body)
        element.style.display = 'block'
        window.addEventListener('resize', reposition)
        let observer
        if (typeof ResizeObserver === 'function' && rowRef.current) {
          observer = new ResizeObserver(reposition)
          observer.observe(rowRef.current)
        }
        return () => {
          window.removeEventListener('resize', reposition)
          observer?.disconnect()
        }
      }, [phase, liveText, liveLanguage, liveProbability, tr])

      const cancel = useCallback(() => {
        generation.current++
        const active = activeRef.current
        activeRef.current = undefined
        if (active) {
          clearAutoFinish(active)
          active.abort.abort()
          void active.capture.dispose()
          cancelHostStream(active.streamId)
          active.streamId = undefined
        }
        setLiveText('')
        setLiveProbability(0)
        setPending('')
        setMessage('')
        setSetupError('')
        setPhase('idle')
      }, [])

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && (activeRef.current || phase === 'setup')) {
            event.preventDefault()
            cancel()
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => {
          window.removeEventListener('keydown', onKeyDown)
        }
      }, [cancel, phase])

      useEffect(() => () => {
        generation.current++
        const active = activeRef.current
        activeRef.current = undefined
        if (active) {
          clearAutoFinish(active)
          active.abort.abort()
          void active.capture.dispose()
          cancelHostStream(active.streamId)
          active.streamId = undefined
        }
      }, [])

      function feedback(text) {
        setPending('')
        setMessage(text)
        setMessageVersion((value) => value + 1)
        setPhase('feedback')
      }

      function clearAutoFinish(active) {
        if (active.autoFinishTimer !== undefined) {
          clearTimeout(active.autoFinishTimer)
          active.autoFinishTimer = undefined
        }
      }

      function armAutoFinish(active) {
        clearAutoFinish(active)
        const seconds = autoFinishSecondsRef.current
        if (!(seconds > 0) || active.finishing || !active.lastLiveText) return
        active.autoFinishTimer = setTimeout(() => {
          active.autoFinishTimer = undefined
          if (activeRef.current !== active || active.finishing) return
          void finishRef.current?.()
        }, seconds * 1000)
      }

      function updateLive(active, text, language, probability) {
        if (!aliveRef.current) return
        const nextText = text || ''
        if (active.lastLiveText !== nextText) {
          active.lastLiveText = nextText
          if (nextText) armAutoFinish(active)
          else clearAutoFinish(active)
        }
        setLiveText(nextText)
        if (language) setLiveLanguage(language)
        if (typeof probability === 'number' && Number.isFinite(probability)) setLiveProbability(probability)
      }

      function enqueueBatch(active, samples) {
        if (!samples || samples.length === 0) return
        active.sendQueue = active.sendQueue.then(async () => {
          if (active.abort.signal.aborted || activeRef.current !== active) return
          const response = await fetch(`/tinyasr-voice/stream/push?id=${encodeURIComponent(active.streamId)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/octet-stream' },
            body: samples.buffer,
            credentials: 'same-origin',
            signal: active.abort.signal,
          })
          const data = await readStreamJson(response, tr)
          if (active.abort.signal.aborted || activeRef.current !== active) return
          active.language = data.language || active.language
          updateLive(active, data.text, data.language, data.probability)
        }).catch((error) => {
          if (active.abort.signal.aborted || activeRef.current !== active) return
          void failActive(active, error)
        })
      }

      function flushPendingAudio(active, force = false) {
        if (active.pendingSamples === 0) return
        if (!force && active.pendingSamples < 2560) return
        let total = 0
        for (const chunk of active.pendingChunks) total += chunk.length
        const combined = new Float32Array(total)
        let offset = 0
        for (const chunk of active.pendingChunks) {
          combined.set(chunk, offset)
          offset += chunk.length
        }
        active.pendingChunks = []
        active.pendingSamples = 0
        if (active.streamId) enqueueBatch(active, combined)
        else active.preReady.push(combined)
      }

      function flushPreReady(active) {
        if (!active.streamId || active.preReady.length === 0) return
        const chunks = active.preReady.splice(0)
        let total = 0
        for (const chunk of chunks) total += chunk.length
        const all = new Float32Array(total)
        let offset = 0
        for (const chunk of chunks) {
          all.set(chunk, offset)
          offset += chunk.length
        }
        for (let at = 0; at < all.length; at += 64000) {
          enqueueBatch(active, all.slice(at, Math.min(at + 64000, all.length)))
        }
      }

      function handleChunk(active, chunk) {
        if (activeRef.current !== active || active.abort.signal.aborted) return
        active.pendingChunks.push(chunk)
        active.pendingSamples += chunk.length
        if (active.pendingSamples >= 2560) flushPendingAudio(active, true)
      }

      async function failActive(active, error) {
        if (activeRef.current !== active || active.abort.signal.aborted) return
        activeRef.current = undefined
        clearAutoFinish(active)
        active.abort.abort()
        await active.capture.dispose()
        cancelHostStream(active.streamId)
        active.streamId = undefined
        if (active.generation === generation.current) feedback(recordingError(error, tr))
      }

      function openStream(active) {
        active.streamReady = (async () => {
          try {
            const response = await fetch('/tinyasr-voice/stream/start', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                languages: active.language === 'auto' ? active.autoLanguages : undefined,
              }),
              credentials: 'same-origin',
              signal: active.abort.signal,
            })
            const data = await readStreamJson(response, tr)
            if (active.abort.signal.aborted || activeRef.current !== active) {
              cancelHostStream(data?.id)
              return data
            }
            active.streamId = data.id
            active.language = data.language || active.language
            setLiveLanguage(active.language)
            flushPreReady(active)
            return data
          } catch (error) {
            if (!active.abort.signal.aborted && activeRef.current === active) {
              active.streamError = error
              void failActive(active, error)
            }
            return undefined
          }
        })()
      }

      async function start() {
        if (!catalog || locked || activeRef.current) return
        const tinyasr = catalog.providers.find((item) => item.id === PROVIDER_ID)
        if (!tinyasr) {
          feedback(tr('notRegistered'))
          return
        }
        const active = {
          capture: new StreamingCapture(),
          abort: new AbortController(),
          span: inputActions.captureInsertion(),
          language: currentLanguage,
          autoLanguages: currentLanguage === 'auto' ? [...autoLanguages] : undefined,
          generation: ++generation.current,
          finishing: false,
          streamId: undefined,
          streamReady: undefined,
          streamError: undefined,
          pendingChunks: [],
          pendingSamples: 0,
          preReady: [],
          sendQueue: Promise.resolve(),
          lastLiveText: '',
          autoFinishTimer: undefined,
        }
        activeRef.current = active
        setPending('')
        setMessage('')
        setSetupError('')
        setLiveText('')
        setLiveLanguage(currentLanguage)
        setLiveProbability(0)
        setPhase('requesting')
        // Always ask the provider to re-check the selected language as capture starts:
        // auto mode refreshes both pinned packs and TinyLID; explicit mode refreshes its pack.
        try { void unwrapRemote(speech.prepare(PROVIDER_ID), tr).catch(() => undefined) } catch { /* the stream handshake reports errors */ }
        openStream(active)
        try {
          await active.capture.start(
            (chunk) => handleChunk(active, chunk),
            (error) => { void failActive(active, error) },
          )
          if (activeRef.current !== active || active.generation !== generation.current) {
            await active.capture.dispose()
            return
          }
          setPhase('recording')
        } catch (error) {
          await active.capture.dispose()
          active.abort.abort()
          cancelHostStream(active.streamId)
          active.streamId = undefined
          if (activeRef.current === active) activeRef.current = undefined
          if (active.generation === generation.current) feedback(recordingError(error, tr))
        }
      }

      async function finish() {
        const active = activeRef.current
        if (!active || active.generation !== generation.current) return
        if (phase !== 'recording') return
        if (active.finishing) return
        active.finishing = true
        clearAutoFinish(active)
        setPhase('transcribing')
        try {
          await active.capture.stop()
          if (activeRef.current !== active || active.generation !== generation.current) return
          flushPendingAudio(active, true)
          await active.streamReady
          if (active.streamError) throw active.streamError
          flushPreReady(active)
          await active.sendQueue
          if (activeRef.current !== active || active.generation !== generation.current) return
          if (!active.streamId) throw new Error(tr('streamFailed', { status: 500 }))
          const response = await fetch(`/tinyasr-voice/stream/finish?id=${encodeURIComponent(active.streamId)}`, {
            method: 'POST',
            credentials: 'same-origin',
            signal: active.abort.signal,
          })
          const result = await readStreamJson(response, tr)
          if (activeRef.current !== active || active.generation !== generation.current) return
          const text = (result?.text || '').trim()
          if (!text) {
            feedback(tr('noSpeech'))
            return
          }
          if (result?.language) setLiveLanguage(result.language)
          if (!inputActions.insertText(text, active.span)) {
            setPending(text)
            setMessage(tr('conflict'))
            setMessageVersion((value) => value + 1)
            setPhase('feedback')
            return
          }
          setPending('')
          setMessage('')
          setPhase('idle')
        } catch (error) {
          cancelHostStream(active.streamId)
          active.streamId = undefined
          if (activeRef.current === active && active.generation === generation.current) feedback(errorText(error))
        } finally {
          if (activeRef.current === active) {
            activeRef.current = undefined
            clearAutoFinish(active)
            void active.capture.dispose()
            setLiveText('')
          }
        }
      }

      finishRef.current = finish

      async function changeLanguage(event) {
        const next = event.target.value
        setSetupError('')
        setLanguageSaving(true)
        try {
          await unwrapRemote(speech.configure({ providerId: PROVIDER_ID, language: next }), tr)
          await refreshCatalog()
        } catch (error) {
          setSetupError(tr('languageChangeFailed', { message: errorText(error) }))
        } finally {
          setLanguageSaving(false)
        }
      }

      async function savePreferencePatch(patch, rollback) {
        setLanguageSaving(true)
        try {
          const response = await fetch('/tinyasr-voice/preferences', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(patch),
            credentials: 'same-origin',
          })
          const preferences = await readStreamJson(response, tr)
          if (typeof preferences.autoFinishSeconds === 'number') {
            setAutoFinishSeconds(normalizeAutoFinishSeconds(preferences.autoFinishSeconds))
          }
          if (Array.isArray(preferences.autoLanguages)) {
            setAutoLanguages(normalizeAutoLanguages(preferences.autoLanguages))
          }
          if (typeof preferences.recordingIndicator === 'string') {
            setRecordingIndicator(normalizeRecordingIndicator(preferences.recordingIndicator))
          }
        } catch (error) {
          rollback?.()
          setSetupError(tr('settingsSaveFailed', { message: errorText(error) }))
        } finally {
          setLanguageSaving(false)
        }
      }

      function changeAutoFinish(event) {
        if (event.target.value === '') return
        const previous = autoFinishSeconds
        const next = normalizeAutoFinishSeconds(event.target.value, previous)
        setSetupError('')
        setAutoFinishSeconds(next)
        void savePreferencePatch({ autoFinishSeconds: next }, () => setAutoFinishSeconds(previous))
      }

      function changeRecordingIndicator(event) {
        const previous = recordingIndicator
        const next = normalizeRecordingIndicator(event.target.value, previous)
        if (next === previous) return
        setSetupError('')
        setRecordingIndicator(next)
        void savePreferencePatch({ recordingIndicator: next }, () => setRecordingIndicator(previous))
      }

      function toggleAutoLanguage(code) {
        setSetupError('')
        const selected = autoLanguages.includes(code)
        if (selected && autoLanguages.length === 1) {
          setSetupError(tr('selectAtLeastOneLanguage'))
          return
        }
        const previous = autoLanguages
        const next = selected
          ? previous.filter((item) => item !== code)
          : [...previous, code]
        setAutoLanguages(next)
        void savePreferencePatch({ autoLanguages: next }, () => setAutoLanguages(previous))
      }

      async function retryPrepare() {
        try {
          await unwrapRemote(speech.prepare(PROVIDER_ID), tr)
        } catch {
          // The provider publishes a preparation failure through its state.
        }
        await refreshCatalog()
      }

      function insertPending() {
        if (inputActions.insertText(pending, inputActions.captureInsertion())) {
          setPending('')
          setMessage('')
          setPhase('idle')
          return
        }
        setMessage(tr('conflict'))
        setMessageVersion((value) => value + 1)
      }

      const providerDot = preparatory?.phase === 'ready' || preparatory?.phase === 'standby'
        ? 'tv-dot-ready'
        : preparatory?.phase === 'failed' ? 'tv-dot-error' : 'tv-dot-wait'
      const statusGlyph = !provider || preparatory?.phase === 'failed'
        ? '!'
        : preparatory?.phase === 'ready' || preparatory?.phase === 'standby'
          ? '✓'
          : preparatory?.phase === 'unprepared'
            ? '↓'
            : preparatory?.phase === 'cancelled'
              ? '↻'
              : '…'

      if (!catalog) {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'tv-idle', 'data-tinyasr-phase': 'idle' },
            catalogError
              ? h('button', {
                  type: 'button',
                  className: 'tv-button tv-retry',
                  'aria-label': tr('catalogUnavailableAria'),
                  title: tr('catalogUnavailableTitle', { message: catalogError }),
                  onClick: () => { void refreshCatalog() },
                }, h('span', { 'aria-hidden': true }, '!'), h('span', null, tr('retryCatalog')))
              : h('button', {
                  type: 'button',
                  className: 'tv-button',
                  'aria-label': tr('loadingCatalog'),
                  title: tr('loadingCatalog'),
                  disabled: true,
                }, h('span', { className: 'tv-spinner', 'aria-hidden': true }))))
      }

      if (phase === 'idle') {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'tv-idle' },
            h('button', {
              type: 'button',
              className: 'tv-button',
              ref: languageButtonRef,
              title: tr('languageButtonTitle', { language: currentLabel, status }),
              'aria-label': tr('languageButtonAria', { language: currentLabel, status }),
              disabled: locked || !provider,
              onClick: () => { setSetupError(''); setMessage(''); setPending(''); setPhase('setup') },
            },
            h('span', null, languageBadge(currentLanguage, tr)),
            h('span', { className: 'tv-glyph', 'aria-hidden': true }, statusGlyph),
            h(ChevronIcon)),
            h('span', { className: 'tv-mic-anchor' },
              h('button', {
                type: 'button',
                className: 'tv-button',
                ref: micButtonRef,
                title: tr('micTitle', { status }),
                'aria-label': tr('micAria', { status }),
                disabled: locked,
                onClick: () => { void start() },
              }, h(MicIcon)),
              h('span', { className: `tv-dot ${providerDot}`, 'aria-hidden': true }))))
      }

      if (phase === 'setup') {
        return h(React.Fragment, null,
          h('style', null, CSS),
          h('div', { className: 'tv-setup', 'data-tinyasr-phase': 'setup' },
            h('div', { className: 'tv-row' },
              h('button', { type: 'button', className: 'tv-icon-btn', ref: setupCloseRef, 'aria-label': tr('closeLanguageAria'), title: tr('close'), onClick: cancel }, h(CloseIcon)),
              h('span', { className: 'tv-brand' }, tr('brand')),
              h('label', null,
                h('span', { className: 'tv-sr-only' }, tr('languageLabel')),
                h('select', {
                  className: 'tv-select',
                  ref: setupSelectRef,
                  'aria-label': tr('languageSelectAria'),
                  value: currentLanguage,
                  disabled: languageSaving || locked,
                  onChange: (event) => { void changeLanguage(event) },
                }, languages.map((code) => h('option', { key: code, value: code }, code === 'auto' ? tr('languageAuto') : (LANGUAGE_NAMES[code] || code))))),
              h('span', {
                className: `tv-status${preparatory?.phase === 'failed' || setupError ? ' tv-status-error' : ''}`,
                title: setupError || status,
                role: 'status',
                'aria-live': preparatory?.phase === 'downloading' ? 'off' : 'polite',
              }, setupError || status),
              h('button', {
                type: 'button',
                className: 'tv-primary-btn',
                disabled: locked || languageSaving,
                onClick: () => { void start() },
              }, h(MicIcon, { size: 14 }), tr('record'))),
            h('div', { className: 'tv-settings', role: 'group', 'aria-label': tr('settingsTitle') },
              h('label', { className: 'tv-setting-row' },
                h('span', null, tr('autoFinishLabel')),
                h('input', {
                  className: 'tv-number',
                  type: 'number',
                  min: 0,
                  max: MAX_AUTO_FINISH_SECONDS,
                  step: 1,
                  value: autoFinishSeconds,
                  disabled: languageSaving || locked,
                  'aria-label': tr('autoFinishLabel'),
                  title: tr('autoFinishHint'),
                  onInput: changeAutoFinish,
                }),
                h('span', null, tr('secondsSuffix'))),
              h('span', { className: 'tv-settings-hint' }, tr('autoFinishHint')),
              h('label', { className: 'tv-setting-row' },
                h('span', null, tr('recordingIndicatorLabel')),
                h('select', {
                  className: 'tv-select',
                  value: recordingIndicator,
                  disabled: languageSaving || locked,
                  'aria-label': tr('recordingIndicatorAria'),
                  title: tr('recordingIndicatorHint'),
                  onChange: changeRecordingIndicator,
                },
                h('option', { value: 'waveform' }, tr('indicatorWaveform')),
                h('option', { value: 'dot' }, tr('indicatorDot')),
                h('option', { value: 'off' }, tr('indicatorOff')))),
              h('span', { className: 'tv-settings-hint' }, tr('recordingIndicatorHint')),
              currentLanguage === 'auto'
                ? h(React.Fragment, null,
                    h('span', { className: 'tv-setting-label' }, tr('autoLanguagesLabel', { count: autoLanguages.length })),
                    h('div', { className: 'tv-lang-grid', role: 'group', 'aria-label': tr('autoLanguagesAria') },
                      autoLanguageOptions.map((code) => h('label', { key: code, className: 'tv-lang-check' },
                        h('input', {
                          type: 'checkbox',
                          checked: autoLanguages.includes(code),
                          disabled: languageSaving || locked,
                          onChange: () => toggleAutoLanguage(code),
                        }),
                        h('span', null, LANGUAGE_NAMES[code] || code)))),
                    h('span', { className: 'tv-settings-hint' }, tr('autoLanguagesHint')))
                : h('span', { className: 'tv-settings-hint' }, tr('autoLanguagesOnlyAuto')),
              h('span', { className: 'tv-settings-hint' }, tr('shortcutHint')))))
      }

      const statusText = phase === 'requesting'
        ? tr('requesting')
        : phase === 'recording'
          ? (prepFailed
              ? tr('listeningWithError', { message: status })
              : `${tr('listeningSwitch')}${busyPreparing ? ` · ${status}` : ''}`)
          : phase === 'transcribing'
            ? (busyPreparing || prepFailed ? tr('transcribingWithStatus', { status }) : tr('transcribingLocal'))
            : message
      const statusError = phase === 'feedback' || prepFailed
      const cancelAria = phase === 'feedback'
        ? tr('closeMessageAria')
        : phase === 'requesting'
          ? tr('cancelStartingAria')
          : phase === 'transcribing'
            ? tr('cancelTranscribingAria')
            : tr('cancelRecordingAria')

      return h(React.Fragment, null,
        h('style', null, CSS),
        h('div', { className: 'tv-row', 'data-tinyasr-phase': phase, ref: rowRef },
          h('button', {
            type: 'button',
            className: 'tv-icon-btn',
            ref: cancelButtonRef,
            'aria-label': cancelAria,
            title: phase === 'feedback' ? tr('close') : tr('cancel'),
            onClick: cancel,
          }, h(CloseIcon)),
          phase === 'recording' && recordingIndicator === 'waveform'
            ? h(AudioWaveform, { activeRef })
            : phase === 'recording' && recordingIndicator === 'dot'
              ? h('span', { className: 'tv-pulse', 'aria-hidden': true })
              : null,
          phase === 'transcribing' || phase === 'requesting' ? h('span', { className: 'tv-spinner', 'aria-hidden': true }) : null,
          h('span', {
            className: `tv-status${statusError ? ' tv-status-error' : ''}`,
            title: statusText,
            role: 'status',
            'aria-live': phase === 'recording' && !prepFailed ? 'off' : phase === 'transcribing' ? 'off' : 'polite',
            'aria-atomic': true,
            key: phase === 'feedback' ? `status-${messageVersion}` : undefined,
          }, statusText),
          phase === 'recording'
            ? h('span', {
                className: 'tv-timer',
                title: tr('timerTitle', { elapsed: formatTime(elapsed) }),
              }, tr('timer', { elapsed: formatTime(elapsed) }))
            : null,
          phase === 'recording'
            ? h('button', {
                type: 'button',
                className: 'tv-primary-btn tv-stop-btn',
                ref: stopButtonRef,
                'aria-label': tr('stopAria'),
                title: tr('stopTitle'),
                onClick: () => { void finishRef.current?.() },
              }, h(StopIcon), tr('stop'))
            : null,
          phase === 'recording' && prepFailed
            ? h('button', {
                type: 'button',
                className: 'tv-primary-btn',
                onClick: () => { void retryPrepare() },
              }, tr('retryCatalog'))
            : null,
          phase === 'feedback' && pending
            ? h('button', { type: 'button', className: 'tv-primary-btn', onClick: insertPending }, tr('insert'))
            : null,
          phase === 'feedback'
            ? h('button', {
                type: 'button',
                className: 'tv-icon-btn',
                ref: recordAgainButtonRef,
                'aria-label': tr('recordAgain'),
                title: tr('recordAgain'),
                disabled: locked || !catalog,
                onClick: () => { void start() },
              }, h(MicIcon))
            : null))
    }

    return {
      inject: ['remote', 'slots', 'locale', 'shortcuts'],
      apply(ctx) {
        ctx.inject(['remote', 'remote:speech', 'slots', 'locale', 'shortcuts'], (scope) => {
          scope.effect(() => scope.locale.register(NS, 'en', STRINGS))
          const speech = scope.remote.speech
          const t = scope.locale.bind(NS)
          const voiceController = { finish: undefined, available: () => false }
          scope.effect(() => scope.shortcuts.register({
            id: 'tinyasr.finish',
            label: () => t('finishShortcutLabel'),
            aliases: ['tinyasr', 'speech to text', 'finish dictation', 'stop dictation', 'voice input'],
            defaults: {},
            regions: ['page', 'editable', 'terminal'],
            modals: [],
            resolve: () => voiceController.available()
              ? { status: 'handled', run: () => voiceController.finish?.() }
              : { status: 'pass' },
          }))
          scope.slots.inject('conversation.input.activity', () => scope.slots.register({
            name: 'conversation.input.activity',
            priority: -10,
            locale: NS,
            inject: () => ({ speech, voiceController }),
          }, TinyASRVoice))
        })
      },
    }
  },
})
