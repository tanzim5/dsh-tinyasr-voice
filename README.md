# TinyASR local voice for DeepSeek Harness

Local, real-time, **offline-after-first-download** dictation for the DSH message composer, backed by
[TinyASR](https://github.com/dkaraush/tinyasr) and its official WebAssembly runtime. No cloud ASR; audio never leaves the machine.

## Install in DSH

Tested with **DSH Desktop 0.4.0-rc.2 on Windows x64** (the plugin declares `engines.dsh: ^0.4.0-rc.2`). You need a
microphone with microphone permission; keep the bundled `@deepseek-ai/dsh-experimental-voice-input-bundle` enabled
(it supplies the speech registry, authenticated browser speech API and fallback microphone UI).

### From Discover (recommended)

1. Open **Plugins** in DSH.
2. Under **Experimental plugins**, enable **Custom plugin indexes**. This adds the **Discover** tab.
3. Open **Discover → Add index source** and paste:

   ```text
   https://raw.githubusercontent.com/tanzim5/dsh-tinyasr-voice/main/index.json
   ```

4. Open **TinyASR local voice** and click **Install**.
5. Refresh or reopen the DSH window if the composer still shows the old microphone.

### Direct install

In the DSH plugin manager, install the pinned v0.6.1 Git spec:

```text
git+https://github.com/tanzim5/dsh-tinyasr-voice.git#55c5472d4098f079fc1c3fe2ae5770f2671ed3c9
```

You can also add the Git repository as a custom index source: `git+https://github.com/tanzim5/dsh-tinyasr-voice.git`
(the repository root contains the format-1 `index.json`).

**First recording:** recognition itself is local, but the first use needs internet access to download the selected
model packs from Hugging Face or HF-Mirror (SHA-256 verified). After that recognition works offline. The default set is
about 72–74 MiB compressed; each additional language pack is roughly 28–38 MiB. Models are never bundled in the plugin
package.

## Screenshots

**TinyASR settings** — 6-second default auto-finish, **Recording indicator** (`Voice waveform` / `Pulse dot` / `Hidden`),
Auto-language multi-select and finish-shortcut hint.

![TinyASR settings panel](docs/screenshots/tinyasr-settings.png)

**Live recording UI** — glass live-transcript panel centered over the dictation row, five-bar voice waveform,
elapsed-only timer and the pill-shaped **Stop** button. (Short silent test capture; no transcript inserted.)

![TinyASR live recording UI](docs/screenshots/live-recording-waveform.png)

**Finish shortcut** — DSH Settings → Keyboard shortcuts, filtered to TinyASR; no shortcut is bound by default.

![TinyASR finish shortcut](docs/screenshots/finish-shortcut.png)

**Discover listing** — TinyASR local voice 0.6.1 from the personal plugin index, marked Installed.

![TinyASR in Discover](docs/screenshots/discover-listing.png)

## Resource usage

Measured on this **Windows x64** machine with DSH Desktop `0.4.0-rc.2` using the repository's standalone Node probes.
These are practical ballparks, not a controlled benchmark across hardware. The memory probe measures a separate Node
process (main thread + WASM worker), so the full DSH Desktop process will use more. Detailed probe tables are under
[Streaming and memory details](#streaming-and-memory-details).

### CPU

TinyASR runs in a **single-threaded WASM worker**; it does not try to use every core. The useful measure is the
real-time factor (wall seconds per second of audio; **below 1.0 is faster than real time**):

| Stream | Measured real-time factor |
| --- | ---: |
| English (11 s clip) | **0.75–0.83×** |
| Short Bangla (~3.2 s) | **~1.2–1.4×** |
| Longer Bangla (~6.4 s) | **~1.2–1.3×** |
| English → Bangla mixed (15.79 s) | **~0.88–1.03×** |
| Bangla → English mixed (15.79 s) | **~0.88–1.03×** |

A later run on the same machine measured 0.79× English, 1.34× short Bangla, 1.07× longer Bangla and 0.90–0.99× for
the mixed streams. Expect variation with CPU load. Whole-file beam-4 fallback inference is much faster than real time.

### RAM

| Stage | Process RSS | WASM linear memory |
| --- | ---: | ---: |
| Process start | 50.0 MiB | — |
| Cache checked, no worker | 65.8 MiB | — |
| English stream finished | 227.5 MiB | 92.6 MiB |
| English→Bangla stream finished (peak) | 283.2 MiB | 130.9 MiB |
| After idle worker termination | 63.8 MiB | released |

The worker and its WASM heap are released after **15 seconds idle** (`idleTimeoutMs`). Active memory is real model
memory: roughly **~228 MiB RSS** for English and around **~283 MiB RSS** at the English→Bangla peak in the probe.
In Auto mode only the current sentence's float32 audio is retained for possible language replay (roughly 64 KB/s,
~3.8 MB/min of the current sentence); earlier sentences keep words only. Audio is never written to disk.

### Storage

| Item | Size |
| --- | ---: |
| Plugin package (packed) | **656.2 kB** |
| Plugin unpacked (`npm pack` / installed folder) | **~2.0–2.06 MiB** |
| First-run model cache: English + Bangla + TinyLID + Silero VAD + TinyPar | **72.3 MiB measured** (~74 MiB compressed estimate) |
| Each additional language pack | **~28–38 MiB** |
| Recorded audio written to disk | **0** (audio is never stored) |

The measured default cache contains `en-ru-uk.tzf.gz` 31.85 MiB, dedicated `bn.tzf.gz` 34.17 MiB, TinyLID 3.7 MiB,
Silero VAD 1.85 MiB and TinyPar 0.68 MiB under `<DSH_HOME>/speech-to-text/tinyasr`. Selected packs download on
first use and stay cached until removed. Only one model pack is loaded at a time.

## Features

It replaces DSH's cloud-first composer microphone with:

- **Real-time local streaming**: the microphone is resampled to 16 kHz mono float audio in an `AudioWorklet`,
  streamed to the DSH Host in ~160 ms batches, and decoded incrementally by TinyASR's live session API. Partial
  text appears in a floating live-transcript panel above the composer while you speak; Stop commits the final
  transcript to the draft as one editable insertion. No audio leaves the machine.
- **Multilingual Auto mode**: TinyLID (the spoken-language identifier included in TinyASR's WASM) chooses between
  the languages selected in the TinyASR settings panel (English and Bangla by default, with no fixed pack limit). Pause for
  about **1.5 seconds** after a sentence and the next sentence starts with a fresh language check: previous
  sentences are kept, and only the current sentence segment is replayed if its language changes. Explicit
  language selection skips TinyLID and restricts recognition to that one pack.
- **Configurable auto-finish**: when transcript text stops changing for the configured silence window (default
  6 seconds; 0 disables it), the client finishes the stream and inserts the final transcript automatically.
  Recording and streaming survive app switches, so you can leave another program focused and come back to the
  inserted text. This is independent of the 1.5 s sentence-pause language switch.
- **No fixed recording duration**: this is a local model streamed over a loopback channel, so there is no 2:00
  cutoff. Recording continues until Stop, the configured finish shortcut, auto-finish after the silence window,
  or Cancel/Escape. The live timer shows elapsed time only, without a maximum or auto-stop countdown.
- **Configurable finish shortcut**: the client registers a `Finish TinyASR dictation` command with DSH's native
  keyboard-shortcuts service. It has **no default binding**; assign any combination DSH supports in
  **Settings → Keyboard shortcuts**. While recording, the shortcut finishes the stream and performs the same
  insertion as Stop. The Stop button remains available.
- **Recording that survives app switches**: DSH's stock control cancels capture on `window.blur` and when the page
  becomes hidden. This control deliberately has no blur/visibility cancellation listener; switching to another
  program does not stop the microphone or the live stream.
- **Audio-reactive recording indicator**: instead of only a blinking red dot, the recording row shows a compact
  five-bar waveform whose height follows the live microphone level. Levels come from the RMS of each captured
  PCM chunk, with fast attack and smooth decay. In **TinyASR settings → Recording indicator** you can choose
  **Voice waveform** (default), **Pulse dot**, or **Hidden**. Reduced-motion preference replaces the wobble with a
  steady level meter. The Stop button is a slim rounded pill with a compact red stop glyph, subtle tinted hover
  and press feedback.
- **Composer-aligned live transcript**: the floating live-transcript panel is centered over the active TinyASR
  recording row (not over the whole window), so it stays aligned with the composer even when a sidebar is open
  or the chat pane is narrow. It repositions on window resize and composer/row resize, sits just above the row,
  and uses a modern glass surface with a subtle brand-tinted border and a rounded language/confidence badge.
- **Memory-conscious runtime**: relaxed-SIMD TinyASR runs in one Node `worker_threads` worker. Only one model is
  loaded at a time; models are decompressed directly into WebAssembly memory (no second JS copy); the loaded
  model and WASM heap are reclaimed by terminating the worker after 15 seconds idle (`idleTimeoutMs`). The
  Bengali-specific pack is smaller than the multi-script Indic pack. The browser keeps only the current live
  preview text, and the Host keeps audio only for the current sentence segment.
- **Composer polish**: `AUTO`/`EN`/`BN` language chip, live detection confidence, elapsed recording timer
  (no fixed maximum), visible readiness glyph, retryable download/catalog errors, wrapped error
  messages, keyboard focus transfer across state changes, a settings panel for Auto languages, auto-finish,
  recording-indicator style and shortcut guidance, and all visible copy routed through DSH's client locale
  service (`tinyasr-voice` namespace).

## Use

1. In a chat, find the language chip + microphone at the left side of the composer tool row. The default chip is
   **`AUTO`** for multilingual recognition across the languages selected in settings.
2. Click the **microphone**. Capture starts immediately; the first recording in auto mode shows preparation
   progress and may download the missing packs/TinyLID. You can start speaking while the stream is starting: the
   browser buffers chunks and sends them once the Host session is ready.
3. Speak. The live-transcript panel above the composer updates as TinyASR commits/partial-decodes words. Switch to
   another program if you need to; capture keeps running. The panel header shows the active language and TinyLID
   confidence.
4. Return to DSH and click **Stop**, press your configured finish shortcut, or leave the configured silence
   window to auto-finish. The Host finishes the session and inserts the final transcript into the composer
   draft at the cursor where recording began. Review/edit it and send normally; the plugin never submits.
5. Click the **language chip** to open TinyASR settings. Choose **Auto (multilingual)**, English, বাংলা, or any
   other TinyASR language. In Auto, tick the languages TinyASR may recognize and set **Auto-finish after
   silence** in seconds (0 turns it off). The chip shows `AUTO`, `EN`, `BN`, etc.
6. To finish from the keyboard, open **DSH Settings → Keyboard shortcuts**, find **Finish TinyASR dictation**,
   and record any supported combination. No default shortcut is assigned. The TinyASR settings panel shows the
   same hint.

The live preview is not written into the draft until Stop or auto-finish; this keeps the draft stable and lets
TinyASR's full-context second pass correct partial words. The final insertion is one undoable edit in the
composer. If the draft changed in the meantime, the transcript is preserved and offered through **Insert**
instead of overwriting your changes.

Recording has no fixed time limit. The timer shows only elapsed time; recording continues until Stop, the
configured finish shortcut, auto-finish after your configured silence window, or Cancel/Escape.

### Pause-separated multilingual sentences

Auto mode uses the languages ticked in its settings panel. English and Bangla are selected by default; tick any
number of languages DSH supports. Selected packs that are not cached yet are downloaded, verified and cached
under `<DSH_HOME>/speech-to-text/tinyasr/models` on the first recording that needs them. Untick a language to
keep it out of Auto while retaining its cached files. The machine-wide defaults remain the Host's
`pinnedLanguages` (English and Bangla in the bundled patch). The ticked list, the auto-finish timeout and the
recording-indicator choice are saved through DSH's server-side storage service in the `tinyasr_voice` key-value
unit (the JSON backend keeps it at `<DSH_HOME>/storages/tinyasr_voice.json`), not in browser-local storage and not
in the profile patch.

Speak a sentence, then leave about 1.5 seconds of silence before the next sentence. After that pause the finished
sentence is finalized and its session, audio and recognition state are released; the next sentence begins with a
fresh TinyLID check, so it may use a different model. Words from earlier sentences stay in the transcript. For
example, an English sentence followed by 1.5 seconds of silence and then a Bangla sentence produces both sentences
in order, with the Bangla one from the Bengali pack. The reverse works the same way.

TinyASR recognizes one language per live session, not per word. Within an unusually long sentence, TinyLID also
checks at about 1.5, 2.5, 5, 10 and 20 seconds of segment speech; a confident change restarts just that current
segment in the new pack. Pausing after each sentence gives the most deterministic result. The pause threshold is
the Host plugin's `segmentPauseMs` setting (default `1500`). This is separate from **Auto-finish after silence**:
the sentence pause switches language and continues listening; the auto-finish timer (default 6 s) stops the
recording and inserts the transcript. The auto-finish value, the Auto language list and the recording-indicator
choice are saved through the Host's DSH storage unit: changing them in TinyASR settings survives reloads and restarts
without editing the profile config. The keyboard-shortcut binding itself belongs to DSH's own shortcut service,
which stores per-device overrides using DSH's normal keyboard-shortcut persistence.

## Languages and models

The language menu lists Auto first, English next, then the remaining TinyASR language/script variants
alphabetically by display name. The generated catalog in `src/catalog.js` currently has 37 packs covering the
TinyASR demo language set. Examples:

| Selected language | Model pack |
| --- | --- |
| English | `en-ru-uk` (also contains Russian/Ukrainian) |
| বাংলা (Bengali) | dedicated `bn` (35.8 MB compressed, 34.2 MiB) |
| Auto (multilingual) | TinyLID chooses among the Auto languages ticked in settings; one model loaded at a time |
| ગુજરાતી, ਪੰਜਾਬੀ, සිංහල, ଓଡ଼ିଆ, অসমীয়া | `gu-bn-pa-si-or-as` |
| 中文 (Simplified / Traditional) | `zh` |
| 日本語 (Standard / Hiragana / Katakana) | `ja` |
| हिन्दी / मराठी / اردو | `hi-mr-ur` |

TinyASR accepts exactly **one language per recognition session**. Auto mode uses TinyLID to pick the likeliest
language from the selected candidates, then switches/replays the current segment when the answer is confident
enough or at a pause boundary. The Indic/Bengali packs include inline English code-switching, so Banglish
phrases are handled by the Bengali pack. There is no per-word language switch between arbitrary packs. `auto` in
the DSH selection means this multilingual auto mode; explicit selection disables detection and pause
segmentation.

The runtime first loads `vendor/tinyasr/tinyasr-relaxed.wasm` (relaxed SIMD; substantially faster for TinyASR's
INT4 kernels) and falls back to `vendor/tinyasr/tinyasr.wasm` if the runtime rejects relaxed SIMD.

## Streaming and memory details

- **DSH speech Remote**: still implements `SpeechProvider`/`transcribe` for DSH's speech service. That whole-file
  path now also supports `auto` by running TinyLID on the complete WAV and selecting the matching pack. The
  composer itself uses the lower-latency streaming channel.
- **Streaming transport**: four authenticated, same-origin streaming routes owned by this Host plugin:
  `POST /tinyasr-voice/stream/start`, `/push?id=...`, `/finish?id=...`, and `/cancel?id=...`. Audio is posted as
  binary little-endian float32 PCM chunks (16 kHz mono), ~10 KiB per 160 ms batch. Each session is owned by the
  authenticated peer and stays active until finish, cancel, or plugin disposal; there is no fixed recording
  duration or session expiry timer. Each chunk's request body is size-bounded.
  `/stream/start` accepts the Auto language selection, `GET /tinyasr-voice/preferences` supplies the current
  Auto languages, auto-finish timeout and recording indicator, and `POST /tinyasr-voice/preferences` validates a patch and saves it
  durably through DSH's server-side storage hub. The Host opens the `tinyasr_voice` key-value unit lazily (record
  `settings` in table `preferences`), prefers the `json` backend when registered, and serializes concurrent
  read-modify-write saves. The bundle's `autoLanguages`, `autoFinishSeconds` and `recordingIndicator` Config
  fields supply first-run defaults; saved preferences take precedence over them. The storage unit is closed when the plugin is removed.
  All routes require the same authenticated same-origin peer as the streaming routes.
- **TinyASR live session**: `tinyasr_session_new(..., clock, beam=1, low_cpu=1)` with `tinyasr_session_push`
  events (`commit`, `partial`, `replace`). The real WASM monotonic clock lets TinyASR throttle full-context
  re-decodes to keep up; streaming text is greedy and final/full-context passes use the configured beam.
- **TinyLID and sentence segments**: `tinylid_detect` with Silero VAD runs on the current segment's speech at
  about 1.5, 2.5, 5, 10 and 20 seconds of speech, again when a pause boundary is detected, and once at Stop. The
  first confident detection confirms the language; a different language switches when the probability clears the
  threshold and replays the kept current segment. After about `segmentPauseMs` (default 1500 ms) without word
  activity, the segment is finalized, its words are moved to history, and its session and audio are released.
  TinyLID then starts fresh for the next sentence. A final check at Stop can still relabel the last sentence.
- **Model memory**: compressed model files are streamed from gzip directly into WebAssembly memory, avoiding a
  full uncompressed JS buffer. One pack is kept in the worker; switching languages frees the previous model before
  loading the next. WebAssembly linear memory keeps its high-water mark for the life of that worker, so a
  switch's footprint is higher than the first model's. After the recording finishes and no jobs are pending, the
  worker is terminated after `idleTimeoutMs` (default 15000 ms); the WASM heap and model memory are released. The
  next recording reloads the pack from disk (~0.2–0.5 s locally). Set `idleTimeoutMs` in the plugin Host config
  to trade memory for reload latency; set it to `0` to keep the worker until plugin disable.
- **Audio retention**: in Auto mode the worker keeps only the **current sentence segment's** float32 chunks, for
  TinyLID checks and language replay of that sentence. Earlier sentences keep words only. There is no fixed
  recording cap, so a single unusually long sentence without a pause can retain roughly 64 KB per second
  (about 3.8 MB per minute) until that segment is finalized. Explicit single-language mode keeps no audio copy at
  all. Audio is discarded when a segment or stream finishes or is cancelled, and no recording is persisted to disk.

Measured with the standalone Node probe (`node --expose-gc scripts/measure-memory.mjs`, Windows x64, an 11 s
English sample followed by an English→Bangla recording with a 1.6 s pause):

| Probe stage | Process RSS | WASM linear memory |
| --- | ---: | ---: |
| Process start | 50.0 MiB | — |
| Cache checked, no worker yet | 65.8 MiB | — |
| English stream finished | 227.5 MiB | 92.6 MiB |
| English→Bangla stream finished (peak) | 283.2 MiB | 130.9 MiB |
| After idle worker termination (probe used 1 s) | 63.8 MiB | released |

These are measurements of that Node process, including its main thread and worker, not the complete DSH Desktop
process RSS. The production idle timeout is 15 s. First-run model downloads total about 74 MiB compressed
(English 33.4, dedicated Bangla 34.2, TinyLID 3.9, Silero VAD 1.9, TinyPar 0.7 MiB); each additional language
pack is roughly 28–38 MiB.

## Integration details

The bundle is `@tanzim5/dsh-tinyasr-voice` (version 0.6.1). Its patch:

1. overrides the `speech-to-text` selection to `defaultProvider: tinyasr-local`, language `auto`, and puts
   `tinyasr-local` first in `autoOrder`;
2. inserts the `speech-to-text-tinyasr` Host row with `dataRoot: dshHomePath('speech-to-text', 'tinyasr')`,
   `pinnedLanguages: [en, bn]`, `autoLanguages: [en, bn]`, `autoDetect: true`, `segmentPauseMs: 1500`,
   `autoFinishSeconds: 6`, `recordingIndicator: waveform`, and `idleTimeoutMs: 15000`.

The Host provider registers id `tinyasr-local` and lists `auto` plus all supported language codes. It runs
TinyASR's official WASM in a Node `worker_threads` worker; it does not invoke Python, a compiler, a cloud API, or
DeepSeek's ASR endpoint. The Host Config uses `@deepseek-ai/schemastery` (one runtime dependency) for schema
validation and defaults. Saved preferences live in DSH's `tinyasr_voice` storage unit rather than in the profile
config. The client entry injects `remote`, `slots`, `locale`, and `shortcuts`;
it mounts the speech Remote, registers the `tinyasr.finish` command with DSH's shortcut service (defaults `{}`),
registers in `conversation.input.activity` at priority `-10` with locale namespace `tinyasr-voice`, and requests
microphone PCM through `AudioContext` + an inline `AudioWorklet` resampler. The stock client plugin stays loaded
so its Remote contribution remains available and removing this bundle restores the stock microphone and removes
the streaming routes.

## Privacy and network behavior

- Microphone audio is processed in DSH's renderer; only the completed 16 kHz PCM stream is posted to the DSH Host
  on loopback through the authenticated same-origin routes above.
- The Host sends audio only to the local `tinyasr-local` worker. It makes no network request during recognition.
- Network access happens only to download selected/pinned model, TinyLID, VAD and TinyPar files from
  `huggingface.co` or `hf-mirror.com`. Downloads use temporary files, exact size and SHA-256 verification, and
  atomic rename.
- No recording is saved to disk and no audio is sent to DeepSeek or another cloud service.

## Known limits

- **Auto-finish works only while DSH is running and the page remains open.** There is no OS-wide global hotkey or
  background native helper. Leaving DSH in the background works, but closing the app or unloading the page
  cancels capture instead of finishing it. The finish shortcut uses DSH's keyboard-shortcut service, so it
  follows DSH's own platform/window focus rules and is not an OS-global hotkey.
- **Transcript lands on Stop or auto-finish.** The live preview is a panel, not live typing into the draft; the
  final text is inserted into the DSH composer only and is not typed into other applications. Auto-finish waits
  for non-empty transcript text and then for that text to stop changing for the configured number of seconds.
  Prolonged silence before any speech is recognized does not trigger it.
- **No fixed recording duration.** Recording continues until Stop, the configured finish shortcut, auto-finish,
  Cancel/Escape, or the DSH window/page closing. There is no provider 2:00 cutoff; practical length is bounded by
  available memory. In Auto mode a single sentence without a pause retains its audio for possible language replay
  until a pause or Stop (roughly 64 KB per second of that current sentence), so very long unbroken sentences use
  more memory than short sentences. The elapsed timer is not a limit or countdown.
- **One language per recognition session, segmented by pauses.** Auto mode does not switch per word or transcribe
  two languages in parallel. It switches when TinyLID is confident or when a pause ends the current sentence; the
  first second(s) of a sentence can be labeled with the previous language before a switch and replay. Earlier
  sentences are preserved. For reliable sentence-by-sentence mixed-language dictation, leave about 1.5 seconds of
  silence between languages.
- **Auto languages have no fixed count limit.** English and Bangla are selected by default even if you only speak
  one of them; selected packs download on first use and Auto works offline afterwards. The Auto-finish value,
  the ticked Auto languages and the recording-indicator choice are saved through DSH's Host storage service in the `tinyasr_voice` key-value unit
  (`<DSH_HOME>/storages/tinyasr_voice.json` with the JSON backend); they are not stored in browser local storage
  and are not written into the profile patch. If no key-value storage backend is mounted, the preferences routes
  report an explicit error and the client keeps its previous values. The keyboard-shortcut binding is owned by
  DSH's shortcut service and follows its per-device persistence (Web origin storage or Desktop's
  `keybindings.json`), independently of the plugin's storage unit. The multi-select applies to composer
  streaming, not the legacy whole-file `transcribe` fallback.
- Recognition runs locally; accuracy varies by language/script and audio quality. The language menu combines every
  pack offered by the model repository; a row does not claim equal accuracy in every script or dialect. See the
  upstream model card for benchmark details.

## Verification performed

- TinyASR WASM runtime version 10 loads; relaxed-SIMD single-thread sessions use the real WASM clock. Repeated
  probes on this machine measured roughly English 0.75–0.83× realtime, short Bangla 1.4×, longer Bangla
  1.2–1.3×, and the two 15.79 s mixed-language recordings 0.88–1.03×. TinyASR's real-time throttling and machine
  load affect wall time. Whole-file beam-4 fallback inference is much faster than realtime.
- TinyLID loaded (`79` output classes) and detected the English JFK clip as `en` (probability ~0.88) and the
  synthetic Bengali sample as `bn` (~0.70 short, ~0.78 when repeated).
- `node scripts/probe-streaming-provider.mjs` passed with auto mode: English final text exactly matched, Bangla
  short and long recordings both produced `আমি বাংলায় কথা বলি আপনি কেমন আছেন।`, language switched to `bn`, and
  both multilingual recordings passed — `JFK + 1.6 s silence + Bangla` emitted both sentences in order with the
  final language `bn`, and `Bangla + 1.6 s silence + JFK` emitted both in order with the final language `en`;
  each direction reset the session once. The worker was reclaimed after the configured idle timeout
  (`workerRunning: false`, phase `standby`). The English stream explicitly requested `languages: ["en", "bn"]`
  and started with exactly those candidates.
- `node --expose-gc scripts/measure-memory.mjs` measured 227.5 MiB process RSS / 92.6 MiB WASM heap with English
  active, 283.2 MiB RSS / 130.9 MiB WASM heap after the English→Bangla segment, and 63.8 MiB RSS after idle
  worker termination (details in the memory table above).
- `node scripts/probe-provider.mjs` (whole-file DSH provider path) still transcribes JFK exactly (~1.35 s
  inference with relaxed SIMD) and `node scripts/probe-wasm.mjs` reproduces the raw WASM transcription.
- The jsdom/React client suite (`scripts/dom-client-test.mjs`) passes all eight flows: auto language chip and
  streaming capture after blur/visibility changes, live panel text updates and final draft insertion with no WAV
  upload, catalog spinner/error/Retry, preparation failure during recording with wrapped error + Retry + Host
  cancel, elapsed-only recording timer and recording continuing past a legacy `maxDurationSeconds: 1` catalog
  cap with no auto-stop warning or finish, repeated draft-conflict re-announcement, saving Auto-finish 5 s / off
  and the Auto-language ticks through `POST /tinyasr-voice/preferences`, a 2 s auto-finish that stopped, inserted,
  and returned to idle without a Stop click, and a registered `tinyasr.finish` command with no default binding
  that finished and inserted while recording. A five-bar waveform is the default recording indicator and its bar
  heights increase when louder PCM chunks arrive; the pulse-dot option renders only the dot, Hidden renders
  neither, and all three choices save through preferences. The floating live panel centers over the active
  TinyASR row (verified at left 320px for a simulated 500px-wide row centered at 550px in a 1024px viewport) and
  sits 10px above it, with no legacy translateX transform. The Stop button carries the compact stop glyph. The
  start request carried the selected Auto language list and no `maxDurationSeconds`; first-run Auto-finish
  defaults to 6 s.
- `node scripts/test-preferences.mjs` passes against a fake DSH storage hub: first-run defaults (6 s Auto-finish),
  timeout saves
  including off, a 12-language Auto selection (above the removed eight-pack cap), deduplication, validation
  errors that leave saved state unchanged, recording-indicator validation (waveform default, dot/off saves),
  serialized concurrent read-modify-write saves, persistence across
  plugin dispose/recreate, 401 for unauthenticated reads/writes, and explicit 500s when storage or its
  key-value facet is unavailable. The same `tinyasr_voice` descriptor was also run against DSH 0.4.0-rc.2's real
  `JsonStorageBackend` in a temporary directory: it wrote `tinyasr_voice.json` with
  `tables.preferences.settings`, rejected a double-open, and read the saved values back after reopening.
- The final live DSH check showed `@tanzim5/dsh-tinyasr-voice@0.6.1` installed from pinned Git commit
  `fbe2923fe4b630773fff468b464937df8a4498b8`; the installed Host/client manifest files matched the committed
  Git blobs, and the Host Config schema reported `autoFinishSeconds` default `6`, `recordingIndicator` default
  `waveform` (choices `waveform`, `dot`, `off`) and no `maxStreamSeconds` field. Both
  `/tinyasr-voice/preferences` and `/tinyasr-voice/stream/start` reject unauthenticated requests with 401. DSH
  storage contained `autoFinishSeconds: 6` and the configured Auto languages; with no saved indicator override,
  the new default waveform applies. All temporary diagnostics and probe routes were removed (they return 404).
- The finished 0.6.1 recording state (animated waveform reacting to live voice, restyled Stop pill and
  composer-centered live transcript glass panel) was
  not captured through live microphone capture in this session. Its DOM, level reactivity and option switching
  are covered by the jsdom/React suite above; live visual rendering and physical microphone/OS app-switch testing
  should still be confirmed once in DSH. Please refresh or reopen the DSH window to load the new client bundle.

## Development

The published package is installed in the desktop profile from its pinned Git commit. Reinstall the pinned Git
commit with DSH's plugin manager to pick up Host changes. Avoid `link:`-installing this workspace into a profile
you later uninstall: pnpm resolves links through junctions, and removing the linked package can follow them into
the workspace's `node_modules`/`.cache` and Git metadata. Installing from Git keeps the workspace untouched.

```powershell
# Refresh the pinned upstream language catalog and TinyLID/model metadata (network needed).
node scripts/build-catalog.mjs

# Rebuild the browser entry after editing src/client.template.js.
node scripts/build-client.mjs

# TinyASR WASM, provider, and streaming probes (use cached fixtures under .cache/).
node scripts/probe-wasm.mjs
node scripts/probe-provider.mjs
node scripts/probe-streaming-provider.mjs
node --expose-gc scripts/measure-memory.mjs

# Client behavior/UX flow test (needs .cache/harness jsdom + React install).
node scripts/dom-client-test.mjs

# Host preference storage tests using a fake DSH storage backend (no network or live profile writes).
node scripts/test-preferences.mjs
```

Runtime files are `index.js`, `client.js`, `src/{catalog,downloads,recognizer,worker}.js`,
`vendor/tinyasr/{tinyasr.wasm,tinyasr-relaxed.wasm}`, the locale metadata, patch, and icon. The `.cache/`, test
fixtures, and `scripts/` are development-only and are not exported by the package; the downloaded language models
are never packaged.

## Attribution

TinyASR is Apache-2.0; its license is included at `vendor/tinyasr/LICENSE`. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for pinned upstream revisions and notices.
