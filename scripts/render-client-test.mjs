// Developer-only: render the client slot entry through React server rendering to expose import/render bugs.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const require = createRequire(join(root, '.cache', 'harness', 'package.json'))
const React = require('react')
const { renderToString } = require('react-dom/server')

let moduleDefinition
const context = {
  window: { __ModuleLoader__: { load(definition) { moduleDefinition = definition } } },
  navigator: {},
  console,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  btoa,
  DOMException,
  Blob,
  TextEncoder,
  TextDecoder,
  Float32Array,
  Uint8Array,
  DataView,
  ArrayBuffer,
  AbortController,
  URL,
}
context.window = context.window
context.window.AudioContext = undefined
vm.createContext(context)
vm.runInContext(readFileSync(join(root, 'client.js'), 'utf8'), context)
if (!moduleDefinition) throw new Error('client bundle did not call window.__ModuleLoader__.load')
const clientModule = moduleDefinition.factory((id) => {
  if (id === 'react') return React
  throw new Error(`Unexpected require: ${id}`)
})

let registration
const scope = {
  remote: {
    speech: {
      catalog: async () => ({ ok: true, value: { selection: { providerId: 'tinyasr-local', language: 'en' }, providers: [
        { id: 'tinyasr-local', name: 'TinyASR (local INT4)', location: 'host-local', languages: ['auto', 'en', 'bn'], preparation: { phase: 'unprepared' } },
      ] } }),
    },
  },
  slots: {
    inject(_name, callback) { return callback() },
    register(options, Component) { registration = { options, Component }; return () => undefined },
  },
}
clientModule.apply({ inject(_deps, callback) { callback(scope) } })
if (!registration) throw new Error('client plugin did not register the activity slot')
const element = React.createElement(registration.Component, {
  inputActions: { captureInsertion() { return null }, insertText() { return true } },
  locked: false,
  onActiveChange() {},
  speech: scope.remote.speech,
})
const html = renderToString(element)
console.log(html.slice(0, 3000))
console.log(`rendered ${html.length} chars`)
