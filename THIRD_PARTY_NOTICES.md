# Third-party notices

## TinyASR

- Project: https://github.com/dkaraush/tinyasr
- Model repository: https://huggingface.co/TelegramMessenger/TinyASR
- Runtime source commit used for the bundled WebAssembly: `c2e03f26442ab2e4b9e14c3919a85eede2f86d84`
- Model revision pinned by the catalog: `0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239`
- License: Apache License 2.0 (see `vendor/tinyasr/LICENSE`)

The bundled `vendor/tinyasr/tinyasr-relaxed.wasm` is the relaxed-SIMD single-thread WebAssembly build published by
the TinyASR project in its `web/` directory; `vendor/tinyasr/tinyasr.wasm` is kept as the SIMD128 fallback. Both
contain the TinyASR recognizer, the TinyLID spoken-language identifier, and their C APIs. Model files, TinyLID,
Silero VAD, and TinyPar are downloaded separately from the pinned Hugging Face revision and verified before use.

Bundled runtime SHA-256 values:

- `tinyasr-relaxed.wasm`: `02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d` (881,201 bytes), the
  default streaming runtime.
- `tinyasr.wasm`: `feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7` (885,977 bytes), used only
  when relaxed SIMD is unavailable.

## Silero VAD

Voice activity detection uses Silero VAD (MIT), shipped inside the TinyASR runtime and model repository.

## Schemastery

The Host plugin uses `@deepseek-ai/schemastery` (MIT) for its DSH Config schema and volatile settings fields.
It is installed as a normal npm dependency of this package; see the package's own `LICENSE` for its full terms.

## Whisper.cpp sample audio (testing only)

`scripts` can use `samples/jfk.wav` from https://github.com/ggerganov/whisper.cpp for local verification. It is not
part of the installed plugin or redistributed in this package.
