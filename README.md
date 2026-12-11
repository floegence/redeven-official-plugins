# Redeven Official Apps

This repository is the reusable source, validation, packaging, and
release framework for Redeven-maintained official Apps. It is not the
ReDevPlugin platform implementation and it does not store user-local App
state.

The current catalog contains Weather and Mind Map. Weather pairs a local clock
with forecasts through ReDevPlugin's brokered network and storage contracts.
Mind Map is an offline-first Canvas editor with brokered user-scoped storage,
optimistic revision checks, multi-document editing, and a portable indentation
DSL for import and export. Retired App source is intentionally absent. Historical tags and
immutable releases remain the audit record.

## Repository Layout

```text
.redevplugin/index.json
apps/
  <app-name>/
    manifest.json
    release.json
scripts/
  build_official_app.mjs
  check_official_apps.mjs
  generate_official_catalog.mjs
tests/
  officialApps.test.mjs
```

## Development

Use a feature worktree. Do not develop on `main`. Enable the tracked hooks
with `git config core.hooksPath .githooks`. Source CI only checks the repository
declarations. The main pre-push hook runs the browser tests, released CLI
catalog validation and dependency audits; provision Chromium's system libraries
before running it on Linux.

```bash
npm ci
npm run apps:ci
npm test
npm run check
npm run catalog:verify
```

When a new official App is added, give it the common `build`,
`build:release`, `test`, and `typecheck` package interface, then use the generic
packager with the released ReDevPlugin CLI:

```bash
node scripts/build_official_app.mjs <app-name>
```

Weather can be built and packaged with:

```bash
npm --prefix apps/weather ci
npm run package:weather
```

Mind Map uses the same commands through `package:mind-map`. Root tests,
dependency installation, CI, and repository validation discover every
`apps/*/manifest.json` plus `release.json` pair instead of maintaining an
App-name list.

The repository index lists each App, its source manifest, and its ordinary
package asset template. Each App uses `<app-name>-v{version}` tags. Both Apps
may release the same version independently. No legacy tag fallback or client
capability negotiation exists.

`npm run catalog:verify` validates the index through the exact released CLI. The
market derives all presentation from `release inspect`; this repository does not
maintain a second catalog or replace author descriptions with display names.

Authors set one `presentation.category` in each source manifest using the
released ReDevPlugin vocabulary: `development`, `infrastructure`, `utilities`,
`data`, `collaboration`, `productivity`, or `other`. Omission means `other`;
invalid explicit values fail validation. Weather declares `utilities` and Mind
Map declares `productivity`. Discovery reads the verified release package, so
changing a category requires a new App release and never an index override.

`npm run release:build -- <app-name>` runs the App's `build:release`, builds
an ordinary package, and records distinct archive and canonical package digests.
`npm run release:verify -- <app-name>` re-inspects the package and checks those
values. Publication uploads only the package and checksum metadata, then reads
back and compares the exact bytes. No signing keys, trust documents, publisher
registration, or review exchange is required. Existing published artifacts are
never replaced.

Weather's package-local release build compiles its WASM worker in a pinned Linux
AMD64 container. Mind Map builds its permissionless storage Worker through the
same package interface. Local output stays under ignored `dist/` directories.

### Source-derived App identity

Authors maintain `app.slug` in `redevplugin.source.v2` and the same short slug
in `.redevplugin/index.json`. They never look up or write a numeric repository ID,
publisher ID, or full `app_id`. Source and index remain unchanged by builds.

`npm run build:<app-name>` uses the released project pipeline with offline
local identity. Once dependencies are installed, it requires neither Git nor
GitHub access. `npm run release:build -- <app-name>` uses `build --release`:
the platform resolves Git origin through GitHub, generates
`github.repo.<repository-id>.<slug>` and bindings under ignored `generated/`,
then runs the canonical Worker and UI build. Forks resolve their own repository
identity automatically. `GITHUB_TOKEN` is optional for public repositories and
recommended in CI to avoid anonymous rate limits.

The release Worker builder fetches the crates pinned in the App's `Cargo.lock`
and checks the Rust 1.98.0 WebAssembly standard library against its distribution
SHA-256. Compilation then runs as the invoking user in a digest-pinned Linux
container with no network, read-only sources and `cargo build --frozen`.
The only output copied into the release is the compiled Worker. To reuse an
already downloaded Rust distribution, set `REDEVEN_WASM_STDLIB_ARCHIVE` to
its `.tar.xz` file. The same pinned SHA-256 is required before extraction.

Packaging and release readback independently compile the current source through
the released CLI, then compare identity, version, and canonical manifest hash.
A failed resolution or stale output prevents publication. Local packages cannot
pass release verification. No publisher registration, App signature, or
official namespace exemption exists. Published release assets remain immutable.
