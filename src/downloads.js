/** Pinned TinyASR model catalog, local artifact verification, and downloads. */
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream, createWriteStream, statSync } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { CATALOG } from './catalog.js'

export const DEFAULT_LANGUAGE = 'en'
export const PINNED_LANGUAGES = ['en', 'bn']
export const SUPPORTED_LANGUAGES = Object.keys(CATALOG.languageToModel)
export const LANGUAGE_NAMES = CATALOG.languageNames
export const MODEL_ORIGINS = CATALOG.origins

export function normalizeLanguage(language, fallback = DEFAULT_LANGUAGE) {
  const candidate = typeof language === 'string' && language.length > 0 && language !== 'auto' ? language : fallback
  if (Object.hasOwn(CATALOG.languageToModel, candidate)) return candidate
  if (Object.hasOwn(CATALOG.languageToModel, fallback)) return fallback
  return DEFAULT_LANGUAGE
}

export function packForLanguage(language) {
  const code = normalizeLanguage(language)
  const model = CATALOG.models.find((item) => item.id === CATALOG.languageToModel[code])
  if (!model) throw new Error(`TinyASR has no model pack for language: ${language}`)
  return {
    code,
    model,
    runtimeCode: model.languages.includes(code) ? code : model.languages[0],
  }
}

export function languageLabel(code) {
  return LANGUAGE_NAMES[code] ?? code
}

export function artifactDescriptors(language, pinnedLanguages = PINNED_LANGUAGES) {
  const languages = language === 'auto' ? pinnedLanguages.filter((code) => Object.hasOwn(CATALOG.languageToModel, code)) : [language]
  if (languages.length === 0) throw new Error('TinyASR automatic language mode needs at least one pinned language')
  const descriptors = [
    {
      kind: 'vad',
      label: 'Silero VAD',
      remoteFile: 'silero_vad.onnx.gz',
      relativePath: 'silero_vad.onnx.gz',
      bytes: CATALOG.artifacts.vad.bytes,
      sha256: CATALOG.artifacts.vad.sha256,
    },
    {
      kind: 'paragraph',
      label: 'TinyPar paragraph model',
      remoteFile: 'tinypar.tpar.gz',
      relativePath: 'tinypar.tpar.gz',
      bytes: CATALOG.artifacts.paragraph.bytes,
      sha256: CATALOG.artifacts.paragraph.sha256,
    },
  ]
  if (language === 'auto') {
    descriptors.push({
      kind: 'tinylid',
      label: 'TinyLID spoken-language model',
      remoteFile: 'tinylid.bin.gz',
      relativePath: 'tinylid.bin.gz',
      bytes: CATALOG.artifacts.tinylid.bytes,
      sha256: CATALOG.artifacts.tinylid.sha256,
    })
  }
  for (const code of languages) {
    const { model } = packForLanguage(code)
    descriptors.push({
      kind: 'model',
      label: `${model.name} model`,
      remoteFile: model.file,
      relativePath: join('models', model.file),
      bytes: model.bytes,
      sha256: model.sha256,
    })
  }
  const seen = new Set()
  return descriptors.filter((descriptor) => {
    if (seen.has(descriptor.relativePath)) return false
    seen.add(descriptor.relativePath)
    return true
  })
}

export function resolveAssetPaths(dataRoot, language) {
  const descriptors = artifactDescriptors(language)
  const byKind = Object.fromEntries(descriptors.map((item) => [item.kind, item]))
  return {
    vadPath: join(dataRoot, byKind.vad.relativePath),
    paragraphPath: join(dataRoot, byKind.paragraph.relativePath),
    modelPath: join(dataRoot, byKind.model.relativePath),
  }
}

export function resolveSharedPaths(dataRoot) {
  return {
    vadPath: join(dataRoot, artifactDescriptors('en')[0].relativePath),
    paragraphPath: join(dataRoot, artifactDescriptors('en')[1].relativePath),
    tinylidPath: join(dataRoot, 'tinylid.bin.gz'),
  }
}

export async function sha256File(path) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}

function sourceOrigins(downloadSource, configuredOrigins) {
  const origins = (configuredOrigins ?? MODEL_ORIGINS).map((origin) => new URL(origin).origin)
  if (downloadSource === undefined) return [...new Set(origins)]
  const selected = new URL(downloadSource).origin
  if (!origins.includes(selected)) throw new Error(`TinyASR download source is unavailable: ${downloadSource}`)
  return [selected]
}

async function downloadOne(descriptor, destination, options) {
  const { origin, revision, signal, onProgress } = options
  const url = `${origin}/TelegramMessenger/TinyASR/resolve/${revision}/models/${descriptor.remoteFile}`
  await mkdir(dirname(destination), { recursive: true })
  const temporary = `${destination}.part-${process.pid}-${randomBytes(6).toString('hex')}`
  let renamed = false
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal,
      headers: { 'user-agent': 'dsh-tinyasr-voice/0.2' },
    })
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status} from ${origin}`)
    const total = Number(response.headers.get('content-length')) || descriptor.bytes
    let completed = 0
    const meter = new Transform({
      transform(chunk, _encoding, callback) {
        completed += chunk.length
        onProgress(completed, total)
        callback(null, chunk)
      },
    })
    await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(temporary), { signal })
    if (completed !== descriptor.bytes) {
      throw new Error(`Downloaded ${completed} bytes, expected ${descriptor.bytes}`)
    }
    const digest = await sha256File(temporary)
    if (digest !== descriptor.sha256) throw new Error(`SHA-256 mismatch for ${descriptor.remoteFile}`)
    await rename(temporary, destination)
    renamed = true
  } catch (error) {
    if (signal.aborted) throw signal.reason ?? error
    throw new Error(`Could not download ${descriptor.label} from ${origin}: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
  } finally {
    if (!renamed) await rm(temporary, { force: true }).catch(() => undefined)
  }
}

export class ArtifactStore {
  constructor(dataRoot, options = {}) {
    this.dataRoot = dataRoot
    this.origins = options.origins ?? MODEL_ORIGINS
    this.revision = options.revision ?? CATALOG.upstream.modelRevision
    this.pinnedLanguages = options.pinnedLanguages ?? PINNED_LANGUAGES
    this.verified = new Map()
  }

  async isVerified(descriptor, path) {
    let info
    try { info = await stat(path) } catch { return false }
    if (!info.isFile() || info.size !== descriptor.bytes) return false
    const cached = this.verified.get(path)
    if (cached && cached.size === info.size && cached.mtimeMs === info.mtimeMs && cached.sha256 === descriptor.sha256) return true
    const digest = await sha256File(path)
    if (digest !== descriptor.sha256) return false
    this.verified.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256: digest })
    return true
  }

  async inspect(language) {
    for (const descriptor of artifactDescriptors(language, this.pinnedLanguages)) {
      const path = join(this.dataRoot, descriptor.relativePath)
      if (!(await this.isVerified(descriptor, path))) return false
    }
    return true
  }

  /**
   * Languages usable by multilingual Auto mode: the configured seeds plus every
   * language of a model pack already present in the cache. Only sizes are
   * checked here; `tinyasr_load` still validates a pack before use.
   */
  cachedCandidates(seed = []) {
    const result = [...new Set(seed)]
    const shared = artifactDescriptors('en')
    for (const descriptor of [shared[0], shared[1]]) {
      try {
        const info = statSync(join(this.dataRoot, descriptor.relativePath))
        if (!info.isFile() || info.size !== descriptor.bytes) return result
      } catch {
        return result
      }
    }
    for (const model of CATALOG.models) {
      try {
        const info = statSync(join(this.dataRoot, 'models', model.file))
        if (!info.isFile() || info.size !== model.bytes) continue
      } catch {
        continue
      }
      for (const code of model.languages) {
        if (!result.includes(code)) result.push(code)
      }
    }
    return result
  }

  /**
   * Verify and download every artifact needed for one language pack.
   * @param language language code accepted by TinyASR
   * @param options download source, cancellation signal and readiness progress callback
   */
  async ensure(language, options) {
    const { downloadSource, signal, publish } = options
    const origins = sourceOrigins(downloadSource, this.origins)
    for (const descriptor of artifactDescriptors(language, this.pinnedLanguages)) {
      const path = join(this.dataRoot, descriptor.relativePath)
      if (await this.isVerified(descriptor, path)) continue
      await rm(path, { force: true }).catch(() => undefined)
      let lastReportedAt = 0
      let lastError
      let downloaded = false
      for (const origin of origins) {
        if (signal.aborted) throw signal.reason ?? new Error('Cancelled')
        publish({ phase: 'downloading', resource: descriptor.label, completedBytes: 0, totalBytes: descriptor.bytes })
        try {
          await downloadOne(descriptor, path, {
            origin,
            revision: this.revision,
            signal,
            onProgress: (completed, total) => {
              const now = Date.now()
              if (now - lastReportedAt < 100 && completed < descriptor.bytes) return
              lastReportedAt = now
              publish({ phase: 'downloading', resource: descriptor.label, completedBytes: completed, totalBytes: total })
            },
          })
          downloaded = true
          break
        } catch (error) {
          if (signal.aborted) throw signal.reason ?? error
          lastError = error
        }
      }
      if (!downloaded) throw lastError ?? new Error(`Could not download ${descriptor.label}`)
      const info = await stat(path)
      this.verified.set(path, { size: info.size, mtimeMs: info.mtimeMs, sha256: descriptor.sha256 })
      publish({ phase: 'downloading', resource: descriptor.label, completedBytes: descriptor.bytes, totalBytes: descriptor.bytes })
    }
  }
}
