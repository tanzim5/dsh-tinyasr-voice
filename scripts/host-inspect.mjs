// Developer diagnostic helper: evaluates one expression in the running DSH Host through its
// loopback experimental Inspector endpoint. Not part of the installed plugin runtime.
const expression = process.argv[2]
if (!expression) {
  console.error('Usage: node scripts/host-inspect.mjs "<expression>"')
  process.exit(2)
}
const list = await (await fetch('http://127.0.0.1:9230/json/list')).json()
const target = list[0]
if (!target?.webSocketDebuggerUrl) throw new Error('DSH Host inspector target is unavailable')
const ws = new WebSocket(target.webSocketDebuggerUrl)
let nextId = 0
const pending = new Map()
ws.onmessage = (event) => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message)
    pending.delete(message.id)
  }
}
await new Promise((resolve, reject) => {
  ws.onopen = resolve
  ws.onerror = reject
})
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++nextId
  pending.set(id, resolve)
  ws.send(JSON.stringify({ id, method, params }))
})
await send('Runtime.enable')
const response = await send('Runtime.evaluate', {
  expression: `(async () => { ${expression} })()`,
  awaitPromise: true,
  returnByValue: true,
})
if (response.result?.exceptionDetails) {
  console.error(JSON.stringify(response.result.exceptionDetails, null, 2))
  process.exitCode = 1
} else {
  const value = response.result?.result?.value
  console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
}
ws.close()
