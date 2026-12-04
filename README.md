# fl-framework (v1.5.0)

Engine-agnostic TypeScript game framework core with commercial-grade adapters for **Cocos Creator**, **Godot (GodotJS)**, **Unity (PuerTS)**, and **MiniGame** hosts (WeChat / Douyin / Alipay / QuickGame).

## Positioning

`fl-framework` keeps gameplay flow, UI/entity lifecycles, asset ownership, networking, audio, timers, storage, red-dot, guide, and configuration tables in pure, strictly typed TypeScript (`strictNullChecks: true`), while delegating engine-specific rendering, node trees, resource loading, and platform I/O to isolated adapter profiles and on-demand subpath bundles.

Downstream projects consume a clean public surface without coupling to internal `src/**` paths:

```ts
import { FLFrameworkLaunch, ui, Entity, asset, event, timer, audio, storage, net } from "fl-framework";
import { installMiniGameAdapters } from "fl-framework/minigame";
import { protobuf } from "fl-framework/protobuf";
import { observable, makeObservable } from "fl-framework/mvvm";
import { installRuntimeProfiler } from "fl-framework/profiler";
import { FLHotUpdateService } from "fl-framework/hot-update";
import { DataTableModule, composeDataTableKey } from "fl-framework/datatable";
```

## Core & Subpath Architecture

### Core Modules (`fl-framework`)

| Namespace / Export | Location | Purpose |
| --- | --- | --- |
| `FLFrameworkLaunch` | `src/base` | Module registry, priority-ordered `update(dt, realDt)`, and deterministic `shutdown()` |
| `event` | `src/event` | Pooled event bus with idempotent disposer return, `unsubscribeByOwner(owner)`, and `tryUnsubscribe` |
| `fsm` / `procedure` | `src/fsm`, `src/procedure` | Zero-allocation finite state machine and application procedure flow |
| `task` / `taskInfra` | `src/task`, `src/base` | Task agents, pools, and cancelable/retryable `FLAsyncTaskQueue` |
| `timer` | `src/timer` | Frame-driven `TimerModule` supporting pause/resume, group `timeScale`, unscaled clock, `countdown`, and `waitSeconds` |
| `audio` | `src/audio` | Cross-engine 5-bus mixer (`Master`/`BGM`/`SFX`/`Voice`/`UI`), BGM stack & crossfade, voice ducking, SFX cooldown/priority eviction |
| `asset` | `src/asset` | `O(1)` ref-counted asset/bundle ownership, scoped retention (`FLAssetScope`), low-memory cleanup, and leak diagnostics |
| `objectPool` | `src/object-pool` | `O(1)` keyed reusable instance pools with capacity/expire eviction |
| `ui` | `src/ui` | 5-layer UI stack (`Page`/`HUD`/`Popup`/`Overlay`/`Toast`), popup queue, modal/freeze coordinators, and multi-column/variable-size `VirtualListController` |
| `Entity` (`entity`) | `src/entity` | Entity grouping, hierarchy attach/detach, pooled instantiation, and scoped asset retention |
| `net` | `src/network` | WebSocket & stream channels (`LengthPrefixedPacketFramer`), `Notify`/`Request`/`Response`/`Push` RPC with `sequence`, timeout, heartbeat, and reconnect policy |
| `http` | `src/http` | Transport-pluggable HTTP client with request deduplication, retry, abort, and bounded FIFO response cache |
| `storage` | `src/storage` | Scoped KV & JSON storage (`global` / `account` / `role`) with migration hooks and `ResilientStorageBackend` (A/B crash-safe backup + HMAC-SHA256 tamper protection) |
| `redDot` | `src/red-dot` | Depth-bucketed hierarchical red-dot tree with leaf providers and single-wave batch evaluation |
| `guide` | `src/guide` | Step-based beginner/feature tutorial state machine with condition gates and persistence |
| `localization` | `src/localization` | Multi-language lookup, fallback chain, positional/named formatting, and async remote/JSON sources |
| `diagnostics` | `src/diagnostics` | Runtime diagnostics snapshots and zero-overhead `hasRuntimeProfilerTraceSinks()` trace hooks |

### On-Demand Subpath Entries

Heavy or platform-specific extensions are split into zero-bloat subpaths across every profile:

| Subpath | Minified Size | Highlights |
| --- | --- | --- |
| `fl-framework/mvvm` | ~66.9 KB | Reactive `observable` / `computed` / `MVVMDataBase` / `MVVMViewBinder` bindings (zero `new Function`) |
| `fl-framework/protobuf` | ~75.2 KB | `protobufjs/light` + pure-closure reflection codec (**0 `eval` / 0 `Function`**, 100% MiniGame audit-safe) |
| `fl-framework/profiler` | ~134.3 KB | In-game HUD & detail profiler panel, render/memory host adapters, and diagnostic bundle sinks |
| `fl-framework/hot-update` | ~22–68 KB | Differential manifest planner, resumable MD5-verified downloads, boot auto-rollback, and **Cocos + Godot (`.pck`/script) + Unity (PuerTS/Catalog/HybridCLR)** backends |
| `fl-framework/minigame` | ~7.8 KB | Cross-host (`wx`/`tt`/`my`/`qg`) HTTP `RequestTask`, `SocketTask` multi-instance WS, `StorageSync`, and lifecycle/memoryWarning binder |
| `fl-framework/datatable` | ~9 KB | Typed read-only `DataTable` & `DataTableModule` (`O(1)` primary/unique/group indexes, lazy deduped loaders, foreign-key validation, transactional `applyHotPatch`) |
| `fl-framework/full` | All-in-one | Convenience entry aggregating core + all subpaths |

## Build Profiles & Extreme Tree-Shaking

```bash
npm install
npm run build-script:release
```

`build-script:release` sequentially builds all 5 isolated profiles (`core -> unity -> godot -> all -> cocos`), restoring root `dist/` to `cocos` and writing SHA-256 metadata to `dist/profiles/manifest.json`:

- **Single-file ESM bundles** (`fl-framework.mjs`, `fl-framework.min.mjs` + subpath `.mjs`/`.min.mjs`) for engine `import-map` or `Resources` loaders.
- **Modular ESM directory** (`dist/profiles/<profile>/esm/**`), wired to the `"bundler"` condition in `package.json` with `/*#__PURE__*/` annotations (downstream Rollup/Vite importing `{ UIKind }` shakes down to **37 bytes**).
- **Pure isolated `.d.ts` bundles** per profile — zero `cc`, `declare module "godot"`, DOM, or Node global type leaks (`--lib ES2022 --types [] --strict --skipLibCheck false` clean).

## Verification Gates & CI

Automated continuous integration is configured in `.cnb.yml` for CNB (`https://cnb.cool/godmud-2026/fl-framework`):

```bash
npm run check:jsdoc             # Public interface JSDoc gate
npm run check:adapter           # Adapter public export surface gate
npm run typecheck               # Strict library typecheck (strictNullChecks: true)
npm run typecheck:test          # Strict regression test suite typecheck
npm run test:regression         # 200+ runtime & v2 optimization regression tests
npm run check:no-eval           # Scans all dist & example bundles for eval / Function
npm run check:release-profiles  # Release profile & package exports contract gate
npm run check:cocos-template    # Cocos Creator 3.8 start template integration gate
npm run build:godot-template-js # Godot 4 + GodotJS template bundle build
npm run check:godot-commercial  # Godot start template & commercial readiness gate
npm run build:unity-template-ts # Unity + PuerTS template TypeScript build & vendor sync
npm run check:unity-template    # Unity + PuerTS template integration & strict TS gate
npm run bench                   # Isolated V8 hot-path & peak-stress micro-benchmarks (--check / --json)
npm run sync:project -- --target <dir> # Auto-detect engine & sync matching profile bundles into a project
npm run create:project -- --engine <godot|cocos|unity> --name <game> --target <dir> # Scaffold commercial project
npm run hotupdate:manifest -- --src <dir> --out <dir> --version <ver> --url <url> # Generate cross-engine hot-update manifests
npm run datatable:gen -- --src <csv-dir> --out-json <dir> --out-ts <file.ts>      # Compile CSV/TSV/JSON tables & TS schemas
```

## Example Projects & Key Documentation

- **Examples**:
  - `examples/cocos/cocos-start-template` — Cocos Creator 3.8.7 template (`CocosFrameworkDriver` + 5-layer UI + profiler + hot-update)
  - `examples/godot/godot-start-template` — Godot 4 + GodotJS commercial starter (`GodotFrameworkDriver` + 5-layer UI + Escape/Back close + profiler)
  - `examples/unity/puerts-start-template` — Unity + PuerTS starter (`UnityFrameworkDriver` + Resources bridge + full subpath vendor sync)
- **Docs**:
  - `docs/project-ai-handoff-entry.zh-CN.md` — Quick AI & maintainer handoff entry
  - `docs/framework-handoff.zh-CN.md` — Architecture & milestone overview
  - `docs/project-usage-guide.zh-CN.md` — Project integration & module usage guide
  - `docs/build-profiles.zh-CN.md` — Multi-profile & modular tree-shaking build guide
  - `docs/api/index.html` — Generated TypeDoc API reference
