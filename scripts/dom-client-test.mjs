// Developer-only jsdom exercise of the streaming client entry and its effects.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const require = createRequire(join(root, '.cache', 'harness', 'package.json'))
const { JSDOM } = require('jsdom')
const React = require('react')
const { createRoot } = require('react-dom/client')
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const { window } = dom
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'KeyboardEvent', 'DOMException', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
  Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true })
}

let lastAudioContext
let lastWorkletNode
let mediaConstraints
let mediaStopped = false
let shortcutCommands = []
const fakeStream = {
  getTracks() {
    return [{
      stopped: false,
      stop() { this.stopped = true; mediaStopped = true },
      addEventListener() {},
    }]
  },
}
Object.defineProperty(window.navigator, 'mediaDevices', {
  configurable: true,
  value: {
    getUserMedia: async (constraints) => {
      mediaConstraints = constraints
      mediaStopped = false
      return fakeStream
    },
  },
})
window.AudioContext = class FakeAudioContext {
  constructor() {
    this.state = 'running'
    this.sampleRate = 48000
    this.destination = {}
    this.audioWorklet = { addModule: async (url) => { this.workletModule = url } }
    lastAudioContext = this
  }
  createMediaStreamSource() { return { connect() {} } }
  createGain() { return { gain: { value: 1 }, connect() {} } }
  resume() { this.state = 'running'; return Promise.resolve() }
  close() { this.state = 'closed'; return Promise.resolve() }
}
window.AudioWorkletNode = class FakeAudioWorkletNode {
  constructor(context, name) {
    this.context = context
    this.name = name
    this.port = { onmessage: null }
    lastWorkletNode = this
  }
  connect() {}
  disconnect() {}
}
globalThis.AudioContext = window.AudioContext
globalThis.AudioWorkletNode = window.AudioWorkletNode
window.URL.createObjectURL = () => 'blob:tinyasr-capture-test'
window.URL.revokeObjectURL = () => undefined

let moduleDefinition
window.__ModuleLoader__ = { load(definition) { moduleDefinition = definition } }
window.eval(readFileSync(join(root, 'client.js'), 'utf8'))
if (!moduleDefinition) throw new Error('client bundle did not call window.__ModuleLoader__.load')
const clientModule = moduleDefinition.factory((id) => {
  if (id === 'react') return React
  throw new Error(`Unexpected require: ${id}`)
})

const errors = []
const originalError = console.error
console.error = (...args) => { errors.push(args.map(String).join(' ')); originalError(...args) }
window.addEventListener('error', (event) => { errors.push(`window.error: ${event.message}`) })

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

const dictionaries = new Map()
const locale = {
  register(ns, localeId, dict) {
    dictionaries.set(`${ns}:${localeId}`, dict)
    return () => dictionaries.delete(`${ns}:${localeId}`)
  },
  bind(ns) {
    return (key, params) => {
      const template = dictionaries.get(`${ns}:en`)?.[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
    }
  },
}

let registration
let effectDisposers = []
function applyClient(speech) {
  for (const dispose of effectDisposers.splice(0)) dispose()
  registration = undefined
  shortcutCommands = []
  const scope = {
    remote: { speech },
    locale,
    effect(callback) {
      const dispose = callback()
      if (typeof dispose === 'function') effectDisposers.push(dispose)
    },
    slots: {
      inject(_name, callback) { return callback() },
      register(options, Component) { registration = { options, Component }; return () => undefined },
    },
    shortcuts: {
      register(command) {
        shortcutCommands.push(command)
        return () => { shortcutCommands = shortcutCommands.filter((item) => item !== command) }
      },
    },
  }
  clientModule.apply({ inject(_deps, callback) { callback(scope) } })
  if (!registration) throw new Error('client plugin did not register the activity slot')
  if (registration.options.priority !== -10) throw new Error('activity slot must shadow at priority -10')
  if (registration.options.locale !== 'tinyasr-voice') throw new Error('activity slot must bind the locale namespace')
  if (!dictionaries.has('tinyasr-voice:en')) throw new Error('client dictionary was not registered through the locale service')
  return registration
}

function makeFixture(options = {}) {
  const state = {
    selection: { providerId: 'tinyasr-local', language: options.language ?? 'auto' },
    providerPhase: options.initialPhase ?? 'unprepared',
    providerMessage: undefined,
    maxDurationSeconds: options.maxDurationSeconds,
    catalogFails: options.catalogFails ?? 0,
    catalogDelayMs: options.catalogDelayMs ?? 0,
    prepare: options.prepare ?? (() => { state.providerPhase = 'standby' }),
    finalText: options.finalText ?? 'Hello from TinyASR.',
    detectedLanguage: options.detectedLanguage ?? 'en',
    finalLanguage: options.finalLanguage,
    pushTexts: options.pushTexts ?? ['Hello', 'Hello from TinyASR.'],
    pushCount: 0,
    streamStartCalls: 0,
    finishCalls: 0,
    cancelCalls: 0,
    pushedSamples: 0,
    pushBatches: [],
    startedLanguage: undefined,
    startLanguages: undefined,
    startBody: undefined,
    preferencesCalls: 0,
    preferenceSaves: [],
    preferences: {
      autoFinishSeconds: options.autoFinishSeconds ?? 6,
      autoLanguages: options.autoLanguages ?? ['en', 'bn'],
      recordingIndicator: options.recordingIndicator ?? 'waveform',
    },
    insertedText: undefined,
  }
  const calls = []
  const speech = {
    catalog: async () => {
      if (state.catalogDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, state.catalogDelayMs))
      if (state.catalogFails > 0) {
        state.catalogFails--
        throw new Error('catalog offline')
      }
      return {
        ok: true,
        value: {
          maxAudioBytes: 4 * 1024 * 1024,
          maxDurationSeconds: state.maxDurationSeconds,
          selection: { ...state.selection },
          providers: [{
            id: 'tinyasr-local', name: 'TinyASR (local INT4)', location: 'host-local', languages: ['auto', 'en', 'bn'],
            preparation: state.providerPhase === 'failed'
              ? { phase: 'failed', message: state.providerMessage }
              : { phase: state.providerPhase },
          }],
        },
      }
    },
    configure: async (patch) => {
      calls.push(['configure', patch])
      if (patch.language) state.selection.language = patch.language
      return { ok: true, value: undefined }
    },
    prepare: () => {
      calls.push(['prepare'])
      state.prepare()
      return { ok: true, value: undefined }
    },
  }
  const respond = (status, data) => ({ ok: status >= 200 && status < 300, status, async json() { return data } })
  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url, 'http://localhost')
    calls.push(['fetch', parsed.pathname, init.method ?? 'GET'])
    if (parsed.pathname === '/tinyasr-voice/preferences') {
      state.preferencesCalls++
      if ((init.method ?? 'GET') === 'POST') {
        const patch = JSON.parse(String(init.body))
        state.preferenceSaves.push(patch)
        Object.assign(state.preferences, patch)
      }
      return respond(200, { ...state.preferences })
    }
    if (parsed.pathname === '/tinyasr-voice/stream/start') {
      state.streamStartCalls++
      state.startedLanguage = state.selection.language
      state.startBody = init.body ? JSON.parse(String(init.body)) : undefined
      state.startLanguages = state.startBody?.languages
      return respond(200, {
        id: `stream-${state.streamStartCalls}`,
        language: state.selection.language === 'auto' ? 'en' : state.selection.language,
        candidates: state.selection.language === 'auto' ? ['en', 'bn'] : [state.selection.language],
        wasmMemoryBytes: 100_000_000,
      })
    }
    if (parsed.pathname === '/tinyasr-voice/stream/push') {
      const samples = new Float32Array(init.body)
      state.pushCount++
      state.pushedSamples += samples.length
      state.pushBatches.push(samples.length)
      const text = state.pushTexts[Math.min(state.pushCount - 1, state.pushTexts.length - 1)] ?? ''
      return respond(200, {
        reset: false,
        text,
        language: state.detectedLanguage,
        probability: 0.91,
        audioSeconds: state.pushedSamples / 16000,
      })
    }
    if (parsed.pathname === '/tinyasr-voice/stream/finish') {
      state.finishCalls++
      return respond(200, {
        text: state.finalText,
        language: state.finalLanguage ?? state.detectedLanguage,
        probability: 0.91,
        audioSeconds: state.pushedSamples / 16000,
        inferenceSeconds: 0.25,
      })
    }
    if (parsed.pathname === '/tinyasr-voice/stream/cancel') {
      state.cancelCalls++
      return respond(200, { ok: true })
    }
    return respond(404, { error: 'not found' })
  }
  window.fetch = fetchMock
  globalThis.fetch = fetchMock
  return { speech, state, calls }
}

const settle = async (ms = 30) => {
  await React.act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })
}

let rootCounter = 0
async function mountFixture(fixture, insertResults = [true]) {
  const mountedRegistration = applyClient(fixture.speech)
  const container = window.document.createElement('div')
  container.id = `root-${++rootCounter}`
  window.document.body.appendChild(container)
  const rootApi = createRoot(container)
  const injected = mountedRegistration.options.inject()
  const props = {
    inputActions: {
      captureInsertion() { return { anchor: 1 } },
      insertText(text, span) {
        fixture.calls.push(['insertText', text, span])
        if (insertResults.length > 0 && typeof insertResults[0] === 'boolean') {
          fixture.state.insertedText = text
          return insertResults.length > 1 ? insertResults.shift() : insertResults[0]
        }
        return true
      },
    },
    locked: false,
    onActiveChange(active) { fixture.calls.push(['active', active]) },
    speech: injected.speech,
    voiceController: injected.voiceController,
    t: locale.bind('tinyasr-voice'),
  }
  await React.act(async () => { rootApi.render(React.createElement(mountedRegistration.Component, props)) })
  return {
    container,
    props,
    async unmount() {
      await React.act(async () => { rootApi.unmount() })
      container.remove()
    },
  }
}

async function emitChunks(count, value = 0.25) {
  await React.act(async () => {
    for (let index = 0; index < count; index++) {
      lastWorkletNode.port.onmessage({ data: new Float32Array(640).fill(value) })
    }
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

async function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  await React.act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
    input.dispatchEvent(new window.Event('change', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

async function setSelectValue(select, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set
  await React.act(async () => {
    setter.call(select, value)
    select.dispatchEvent(new window.Event('change', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

async function mainFlow() {
  const fixture = makeFixture()
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  const { calls, state } = fixture
  await settle(30)

  assert(container.querySelector('.tv-glyph')?.textContent === '↓', 'unprepared glyph missing')
  const idleMic = () => container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  const languageButton = () => container.querySelector('button[aria-label^="Change TinyASR language"]')
  assert(idleMic().getAttribute('aria-label').includes('Model downloads on first use'), 'idle microphone does not expose readiness text')
  assert(window.document.activeElement === window.document.body, 'initial idle mount must not steal focus')
  assert(container.querySelector('.tv-idle .tv-button span')?.textContent === 'AUTO', 'auto language badge missing')

  await React.act(async () => { languageButton().dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(10)
  assert(container.querySelector('[data-tinyasr-phase="setup"]'), 'setup row did not render')
  const select = container.querySelector('select[aria-label="TinyASR recognition language"]')
  assert(select, 'language select missing')
  assert(window.document.activeElement === select, 'opening language settings must focus the select')
  assert(Array.from(select.options).some((option) => option.value === 'auto'), 'auto language option missing')
  await React.act(async () => {
    select.value = 'bn'
    select.dispatchEvent(new window.Event('change', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  assert(calls.some((item) => item[0] === 'configure' && item[1].language === 'bn'), 'language change was not sent to speech.configure')
  assert(state.selection.language === 'bn', 'language selection did not update')
  const closeSetup = container.querySelector('button[aria-label="Close TinyASR language settings"]')
  assert(closeSetup, 'setup close button missing')
  await React.act(async () => { closeSetup.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(20)
  assert(container.querySelector('.tv-idle'), 'closing setup did not return to idle')
  assert(window.document.activeElement === idleMic(), 'returning to idle must focus the microphone button')
  assert(container.querySelector('.tv-idle .tv-button span')?.textContent === 'BN', 'selected language badge missing')

// Back to multilingual auto mode for the streaming session.
  await React.act(async () => { languageButton().dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(10)
  const autoSelect = container.querySelector('select[aria-label="TinyASR recognition language"]')
  await React.act(async () => {
    autoSelect.value = 'auto'
    autoSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  const timeoutInput = container.querySelector('input[aria-label="Auto-finish after silence"]')
  assert(timeoutInput && timeoutInput.value === '6', `auto-finish setting missing or wrong: ${timeoutInput?.value}`)
  const languageChecks = Array.from(container.querySelectorAll('.tv-lang-check input'))
  assert(languageChecks.length === 2 && languageChecks.every((input) => input.checked), 'Auto language checkboxes must default to English and Bangla')
  const bengaliCheck = Array.from(container.querySelectorAll('.tv-lang-check')).find((label) => label.textContent.includes('বাংলা'))?.querySelector('input')
  assert(bengaliCheck, 'Bangla Auto-language checkbox missing')
  await React.act(async () => {
    bengaliCheck.click()
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  await settle(20)
  assert(JSON.stringify(state.preferences.autoLanguages) === JSON.stringify(['en']), `Auto language selection was not sent to the Host: ${JSON.stringify(state.preferences)}`)
  assert(state.preferenceSaves.some((patch) => JSON.stringify(patch.autoLanguages) === JSON.stringify(['en'])), 'Auto language POST missing')
  assert(container.querySelector('.tv-settings')?.textContent.includes('Keyboard shortcuts'), 'shortcut configuration hint missing from settings')
  const closeAuto = container.querySelector('button[aria-label="Close TinyASR language settings"]')
  await React.act(async () => { closeAuto.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(20)
  assert(state.selection.language === 'auto', 'auto language selection did not persist')

  state.providerPhase = 'standby'
  await settle(760)
  assert(container.querySelector('.tv-glyph')?.textContent === '✓', 'ready glyph missing')
  assert(idleMic().getAttribute('aria-label').includes('Ready on this device'), 'idle microphone aria-label lacks ready status')

  const originalGetRect = window.HTMLElement.prototype.getBoundingClientRect
  window.HTMLElement.prototype.getBoundingClientRect = function fakeComposerRect() {
    if (this.classList?.contains('tv-row')) {
      return { x: 300, y: 500, left: 300, top: 500, right: 800, bottom: 540, width: 500, height: 40, toJSON() {} }
    }
    if (this.matches?.('button[aria-label="Cancel TinyASR recording"]')) {
      return { x: 310, y: 508, left: 310, top: 508, right: 338, bottom: 536, width: 28, height: 28, toJSON() {} }
    }
    return originalGetRect.call(this)
  }
  await React.act(async () => {
    idleMic().dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(10)
  assert(container.querySelector('[data-tinyasr-phase="recording"]'), 'microphone click did not enter recording')
  const stop = container.querySelector('button[aria-label="Stop and transcribe"]')
  assert(stop, 'stop button missing while recording')
  assert(window.document.activeElement === stop, 'recording must focus the Stop button')
  assert(calls.filter((item) => item[0] === 'prepare').length === 1, 'microphone start must call prepare unconditionally')
  assert(state.streamStartCalls === 1 && state.startedLanguage === 'auto', `stream start did not use auto mode: ${JSON.stringify({ calls: state.streamStartCalls, language: state.startedLanguage })}`)
  assert(JSON.stringify(state.startLanguages) === JSON.stringify(['en']), `selected Auto languages were not sent: ${JSON.stringify(state.startLanguages)}`)
  assert(mediaConstraints.audio.echoCancellation === false || mediaConstraints.audio.noiseSuppression === false, 'raw microphone constraints were not requested first')
  assert(lastAudioContext.audioWorklet.addModule !== undefined, 'AudioWorklet module was not loaded')
  assert(state.startBody && !('maxDurationSeconds' in state.startBody), `stream start must not request a recording duration cap: ${JSON.stringify(state.startBody)}`)
  const timer = container.querySelector('.tv-timer')
  assert(timer.textContent === '0:00', `timer must show elapsed time only: ${timer.textContent}`)
  assert(timer.title.includes('no fixed time limit'), `timer title must say recording has no fixed time limit: ${timer.title}`)
  assert(!container.querySelector('.tv-status').textContent.includes('Auto-stopping'), 'recording must not show an auto-stop warning')
  const stopIcon = stop.querySelector('.tv-stop-icon')
  assert(stopIcon, 'modern Stop button must contain its compact stop icon')
  const wave = container.querySelector('.tv-wave')
  const waveBars = wave ? Array.from(wave.querySelectorAll('.tv-wave-bar')) : []
  assert(wave && waveBars.length === 5, `default recording indicator must be a five-bar waveform: ${waveBars.length}`)
  assert(!container.querySelector('.tv-pulse'), 'default waveform mode must not also render the pulse dot')
  await settle(90)
  const maxScale = () => Math.max(...waveBars.map((bar) => Number(/scaleY\(([0-9.]+)\)/.exec(bar.style.transform)?.[1] || 0)))
  const quietScale = maxScale()

  await emitChunks(4)
  await settle(90)
  const loudScale = maxScale()
  assert(loudScale > quietScale + 0.15, `waveform did not react to audio level: quiet=${quietScale} loud=${loudScale}`)
  const panel = window.document.body.querySelector('.tv-live-panel')
  assert(panel && panel.style.display === 'block', 'live transcript panel did not appear during recording')
  assert(panel.style.transform === 'none' && panel.style.left === '320px', `live panel must be centered over the TinyASR row, got left=${panel.style.left} transform=${panel.style.transform}`)
  assert(panel.style.bottom === '278px', `live panel must sit above the TinyASR row, got bottom=${panel.style.bottom}`)
  assert(panel.querySelector('.tv-live-body')?.textContent === 'Hello', `live partial text missing: ${panel.textContent}`)
  assert(panel.querySelector('.tv-live-lang')?.textContent.includes('English'), 'live panel language missing')
  assert(state.pushedSamples === 2560, `first audio batch was not streamed: ${state.pushedSamples}`)
  window.HTMLElement.prototype.getBoundingClientRect = originalGetRect

  // Switching apps fires blur and visibilitychange. Capture and streaming must survive both.
  window.dispatchEvent(new window.Event('blur'))
  window.document.dispatchEvent(new window.Event('visibilitychange'))
  await settle(20)
  assert(container.querySelector('[data-tinyasr-phase="recording"]'), 'recording stopped on window blur/visibility change')

  await emitChunks(4)
  await settle(30)
  assert(panel.querySelector('.tv-live-body')?.textContent === 'Hello from TinyASR.', 'live transcript did not update from the next stream response')
  await emitChunks(1)

  await React.act(async () => {
    stop.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 120))
  })
  await settle(30)
  assert(state.finishCalls === 1, 'stream finish was not called')
  assert(state.finalText === 'Hello from TinyASR.' && calls.some((item) => item[0] === 'insertText' && item[1] === state.finalText), 'final transcript was not inserted')
  assert(state.pushedSamples === 9 * 640, `not every captured sample was streamed: ${state.pushedSamples}`)
  assert(JSON.stringify(state.pushBatches) === JSON.stringify([2560, 2560, 640]), `unexpected stream batching: ${JSON.stringify(state.pushBatches)}`)
  assert(mediaStopped && lastAudioContext && lastAudioContext.state === 'closed', 'microphone resources were not released')
  assert(container.querySelector('.tv-idle'), 'control did not return to idle after transcription')
  assert(window.document.activeElement === idleMic(), 'returning to idle after transcription must focus the microphone button')
  assert(panel.style.display === 'none', 'live transcript panel did not hide after transcription')
  assert(errors.length === 0, `React reported errors: ${errors.join(' | ')}`)
  console.log('MAIN:', JSON.stringify({ autoLanguage: true, streamBatches: state.pushBatches, livePreview: true, survivedBlur: true, focus: 'stop-then-idle-mic' }))
  await unmount()
}

async function catalogFlow() {
  const fixture = makeFixture({ catalogFails: 1, catalogDelayMs: 60 })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(5)
  const spinner = container.querySelector('.tv-idle .tv-spinner')
  assert(spinner && spinner.closest('button').disabled, 'loading state must show a spinner button')
  assert(spinner.closest('button').getAttribute('aria-label') === 'Loading TinyASR...', 'loading button lacks an accessible label')
  await settle(130)
  const retry = container.querySelector('.tv-retry')
  assert(retry && !retry.disabled, 'catalog failure must expose an enabled Retry button')
  assert(retry.getAttribute('aria-label').startsWith('TinyASR unavailable'), 'retry button lacks the failure description')
  assert(retry.getAttribute('title').includes('catalog offline'), 'retry title must include the failure message')
  assert(retry.textContent.includes('Retry'), 'retry button must be visibly labelled')
  await React.act(async () => { retry.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(120)
  assert(container.querySelector('button[aria-label^="Dictate locally with TinyASR"]'), 'retry did not recover the idle controls')
  assert(!container.querySelector('.tv-retry'), 'retry button remained after recovery')
  console.log('CATALOG:', JSON.stringify({ loadingSpinner: true, failedRetry: true, recovered: true }))
  await unmount()
}

async function preparationFailureFlow() {
  let failPrepare = true
  const fixture = makeFixture({
    initialPhase: 'standby',
    prepare: () => {
      if (failPrepare) {
        fixture.state.providerPhase = 'failed'
        fixture.state.providerMessage = 'disk full'
      } else {
        fixture.state.providerPhase = 'standby'
        fixture.state.providerMessage = undefined
      }
    },
  })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(30)
  const mic = container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  await React.act(async () => {
    mic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(760)
  const status = container.querySelector('.tv-row[data-tinyasr-phase="recording"] .tv-status')
  assert(status, 'recording row missing')
  assert(status.textContent.includes('TinyASR setup failed: disk full'), `preparation failure was not shown during recording: ${status.textContent}`)
  assert(status.classList.contains('tv-status-error'), 'preparation failure status is not marked as an error')
  assert(window.getComputedStyle(status).whiteSpace === 'normal', 'error status must wrap instead of ellipsizing')
  const retry = Array.from(container.querySelectorAll('.tv-row .tv-primary-btn')).find((button) => button.textContent.trim() === 'Retry')
  assert(retry, 'preparation failure during recording must offer Retry')
  failPrepare = false
  await React.act(async () => { retry.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(80)
  const recovered = container.querySelector('.tv-row[data-tinyasr-phase="recording"] .tv-status')
  assert(recovered && !recovered.classList.contains('tv-status-error'), 'retrying preparation did not clear the error status')
  assert(!Array.from(container.querySelectorAll('.tv-row .tv-primary-btn')).some((button) => button.textContent.trim() === 'Retry'), 'Retry button remained after successful preparation')
  const cancel = container.querySelector('button[aria-label="Cancel TinyASR recording"]')
  assert(cancel, 'recording cancel button missing')
  await React.act(async () => { cancel.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(40)
  assert(container.querySelector('.tv-idle'), 'cancelling recording did not return to idle')
  assert(window.document.activeElement === container.querySelector('button[aria-label^="Dictate locally with TinyASR"]'), 'cancelling must return focus to the microphone button')
  assert(fixture.state.cancelCalls >= 1, 'cancelling did not cancel the Host stream')
  console.log('PREP FAILURE:', JSON.stringify({ visibleDuringRecording: true, retry: true, wrapped: true, hostStreamCancelled: true }))
  await unmount()
}

async function conflictAndUnlimitedRecordingFlow() {
  const fixture = makeFixture({ initialPhase: 'ready', maxDurationSeconds: 1, finalText: 'Keep me', recordingIndicator: 'dot' })
  const view = await mountFixture(fixture, [false, false, true])
  const { container, unmount } = view
  await settle(30)
  const mic = container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  await React.act(async () => {
    mic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(10)
  assert(container.querySelector('.tv-pulse') && !container.querySelector('.tv-wave'), 'pulse-dot option must render the dot instead of the waveform')
  assert(container.querySelector('.tv-timer').textContent === '0:00', 'elapsed timer missing')
  const listening = container.querySelector('.tv-row[data-tinyasr-phase="recording"] .tv-status')
  assert(!listening.textContent.includes('Auto-stopping'), `unexpected auto-stop warning: ${listening.textContent}`)
  await settle(1300)
  assert(container.querySelector('[data-tinyasr-phase="recording"]'), 'recording stopped at the legacy one-second limit')
  assert(fixture.state.finishCalls === 0, 'legacy catalog maxDurationSeconds must not finish the stream')
  assert(container.querySelector('.tv-timer').textContent !== '0:00', 'elapsed timer did not advance past the old limit')
  await emitChunks(4)
  await settle(20)

  const stop = container.querySelector('button[aria-label="Stop and transcribe"]')
  await React.act(async () => {
    stop.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 140))
  })
  await settle(20)
  const feedback = container.querySelector('.tv-row[data-tinyasr-phase="feedback"]')
  assert(feedback, 'failed insertion did not enter feedback')
  const statusBefore = feedback.querySelector('.tv-status')
  assert(statusBefore.textContent.includes('Your draft changed'), `conflict message missing: ${statusBefore.textContent}`)
  const recordAgain = container.querySelector('button[aria-label="Record again"]')
  assert(recordAgain && window.document.activeElement === recordAgain, 'feedback must focus Record again')
  const insertButton = () => Array.from(container.querySelectorAll('.tv-row .tv-primary-btn')).find((button) => button.textContent.trim() === 'Insert')
  assert(insertButton(), 'Insert button missing when transcript is preserved')
  await React.act(async () => { insertButton().dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(20)
  const statusAfter = container.querySelector('.tv-row[data-tinyasr-phase="feedback"] .tv-status')
  assert(statusAfter && statusAfter !== statusBefore, 'repeated Insert failure must re-announce by remounting the live status')
  assert(statusAfter.textContent.includes('Your draft changed'), 'conflict message changed after repeated failure')
  await React.act(async () => { insertButton().dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(20)
  assert(container.querySelector('.tv-idle'), 'successful Insert did not return to idle')
  assert(window.document.activeElement === container.querySelector('button[aria-label^="Dictate locally with TinyASR"]'), 'successful Insert must focus the microphone button')
  const inserts = fixture.calls.filter((item) => item[0] === 'insertText')
  assert(inserts.length === 3 && inserts.every((item) => item[1] === 'Keep me'), `transcript was not preserved across conflicts: ${JSON.stringify(inserts)}`)
  assert(errors.length === 0, `React reported errors: ${errors.join(' | ')}`)
  console.log('CONFLICT:', JSON.stringify({ inserts: inserts.length, reannounced: true, unlimitedBeyondLegacyLimit: true, liveBatch: fixture.state.pushBatches }))
  await unmount()
}

async function hiddenIndicatorFlow() {
  const fixture = makeFixture({ initialPhase: 'ready', recordingIndicator: 'off' })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(30)
  const mic = container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  await React.act(async () => {
    mic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(10)
  assert(container.querySelector('[data-tinyasr-phase="recording"]'), 'hidden-indicator flow did not start recording')
  assert(!container.querySelector('.tv-wave') && !container.querySelector('.tv-pulse'), 'hidden indicator option must render neither waveform nor dot')
  const cancel = container.querySelector('button[aria-label="Cancel TinyASR recording"]')
  await React.act(async () => { cancel.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(30)
  assert(container.querySelector('.tv-idle'), 'cancelling hidden-indicator recording did not return to idle')
  console.log('INDICATOR:', JSON.stringify({ waveform: 'default', dot: 'optional', hidden: true, dotsRemovedFromDefault: true }))
  await unmount()
}

async function settingsFlow() {
  const fixture = makeFixture({ initialPhase: 'ready' })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(30)
  const languageButton = container.querySelector('button[aria-label^="Change TinyASR language"]')
  await React.act(async () => { languageButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await settle(10)
  let timeoutInput = container.querySelector('input[aria-label="Auto-finish after silence"]')
  assert(timeoutInput && timeoutInput.value === '6', `default auto-finish setting wrong: ${timeoutInput?.value}`)
  await setInputValue(timeoutInput, '5')
  await settle(20)
  assert(fixture.state.preferences.autoFinishSeconds === 5, `auto-finish seconds were not saved: ${JSON.stringify(fixture.state.preferences)}`)
  timeoutInput = container.querySelector('input[aria-label="Auto-finish after silence"]')
  await setInputValue(timeoutInput, '0')
  await settle(20)
  assert(fixture.state.preferences.autoFinishSeconds === 0, `auto-finish off setting was not saved: ${JSON.stringify(fixture.state.preferences)}`)
  assert(fixture.state.preferencesCalls >= 1, 'Host preference defaults were not requested')
  assert(fixture.state.preferenceSaves.length === 2, `settings POST count is wrong: ${JSON.stringify(fixture.state.preferenceSaves)}`)
  const indicatorSelect = container.querySelector('select[aria-label="TinyASR recording indicator style"]')
  assert(indicatorSelect && indicatorSelect.value === 'waveform', `default recording indicator setting wrong: ${indicatorSelect?.value}`)
  assert(JSON.stringify(Array.from(indicatorSelect.options).map((option) => option.value)) === JSON.stringify(['waveform', 'dot', 'off']), 'recording indicator choices are wrong')
  await setSelectValue(indicatorSelect, 'dot')
  await settle(20)
  assert(fixture.state.preferences.recordingIndicator === 'dot', 'pulse-dot indicator choice was not saved')
  const indicatorSelectAgain = container.querySelector('select[aria-label="TinyASR recording indicator style"]')
  await setSelectValue(indicatorSelectAgain, 'off')
  await settle(20)
  assert(fixture.state.preferences.recordingIndicator === 'off', 'hidden indicator choice was not saved')
  assert(fixture.state.preferenceSaves.length === 4, `recording indicator POST count is wrong: ${JSON.stringify(fixture.state.preferenceSaves)}`)
  console.log('SETTINGS:', JSON.stringify({ defaultSeconds: 6, savedSeconds: 5, off: 0, autoLanguageCount: fixture.state.preferences.autoLanguages.length, indicator: 'waveform/dot/off' }))
  await unmount()
}

async function autoFinishFlow() {
  const fixture = makeFixture({ initialPhase: 'ready', finalText: 'Inserted automatically after silence.', autoFinishSeconds: 2 })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(30)
  const mic = container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  await React.act(async () => {
    mic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(10)
  assert(container.querySelector('[data-tinyasr-phase="recording"]'), 'auto-finish flow did not start recording')
  assert(fixture.state.finishCalls === 0, 'auto-finish fired before any transcript text arrived')
  await emitChunks(8)
  await settle(40)
  const panel = window.document.body.querySelector('.tv-live-panel')
  assert(panel?.querySelector('.tv-live-body')?.textContent === 'Hello from TinyASR.', 'auto-finish flow did not receive live text')
  await settle(2350)
  assert(fixture.state.finishCalls === 1, `auto-finish did not stop after the configured silence: ${fixture.state.finishCalls}`)
  assert(fixture.state.insertedText === fixture.state.finalText, `auto-finish did not insert the final text: ${fixture.state.insertedText}`)
  assert(container.querySelector('.tv-idle'), 'auto-finish did not return the control to idle')
  assert(panel.style.display === 'none', 'auto-finish did not hide the live transcript panel')
  console.log('AUTO-FINISH:', JSON.stringify({ seconds: 2, finishCalls: fixture.state.finishCalls, inserted: true }))
  await unmount()
}

async function shortcutFlow() {
  const fixture = makeFixture({ initialPhase: 'ready', finalText: 'Finished by shortcut.' })
  const view = await mountFixture(fixture)
  const { container, unmount } = view
  await settle(30)
  assert(shortcutCommands.length === 1, `expected one TinyASR shortcut command: ${shortcutCommands.length}`)
  const command = shortcutCommands[0]
  assert(command.id === 'tinyasr.finish', `unexpected shortcut id: ${command.id}`)
  assert(command.label() === 'Finish TinyASR dictation', `shortcut label wrong: ${command.label()}`)
  assert(Object.keys(command.defaults).length === 0, 'finish shortcut must have no default binding')
  assert(JSON.stringify(command.regions) === JSON.stringify(['page', 'editable', 'terminal']), 'finish shortcut regions are restricted')
  assert(command.resolve({ region: 'page', modal: null, target: null }).status === 'pass', 'idle shortcut must pass through')
  const mic = container.querySelector('button[aria-label^="Dictate locally with TinyASR"]')
  await React.act(async () => {
    mic.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  await settle(10)
  const resolution = command.resolve({ region: 'page', modal: null, target: null })
  assert(resolution.status === 'handled', `recording shortcut must handle the key: ${JSON.stringify(resolution)}`)
  await React.act(async () => {
    resolution.run()
    await new Promise((resolve) => setTimeout(resolve, 140))
  })
  await settle(30)
  assert(fixture.state.finishCalls === 1, `shortcut did not finish the recording: ${fixture.state.finishCalls}`)
  assert(fixture.state.insertedText === fixture.state.finalText, `shortcut did not insert the final text: ${fixture.state.insertedText}`)
  assert(container.querySelector('.tv-idle'), 'shortcut finish did not return to idle')
  assert(command.resolve({ region: 'page', modal: null, target: null }).status === 'pass', 'shortcut must pass through after recording')
  console.log('SHORTCUT:', JSON.stringify({ id: command.id, defaultBinding: false, finished: true, inserted: true }))
  await unmount()
}

await mainFlow()
await catalogFlow()
await preparationFailureFlow()
await conflictAndUnlimitedRecordingFlow()
await settingsFlow()
await autoFinishFlow()
await hiddenIndicatorFlow()
await shortcutFlow()
for (const dispose of effectDisposers.splice(0)) dispose()
console.log('ALL CLIENT FLOWS PASSED')
