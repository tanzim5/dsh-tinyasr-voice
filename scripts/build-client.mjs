import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATALOG } from '../src/catalog.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const template = await readFile(join(root, 'src', 'client.template.js'), 'utf8')
const names = { ...CATALOG.languageNames }
for (const code of Object.keys(CATALOG.languageToModel)) {
  if (!names[code]) names[code] = code
}
const marker = '/*__LANGUAGE_NAMES__*/{}'
if (!template.includes(marker)) throw new Error('Language-name marker is missing from the client template')
const output = template.replace(marker, JSON.stringify(names, null, 2))
await writeFile(join(root, 'client.js'), output, 'utf8')
console.log(`Wrote client.js with ${Object.keys(names).length} language names`)
