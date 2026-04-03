# fl-framework

Engine-agnostic TypeScript game framework core for projects that want shared gameplay/runtime logic with engine-specific adapters layered on top.

## Positioning

`fl-framework` is the reusable core layer of a game/application runtime. It is intended to keep business logic, state flow, messaging, and common runtime services in plain TypeScript, while delegating engine details such as asset loading, prefab instantiation, UI mounting, entity creation, and socket/platform specifics to adapter helpers.

Public exports are centered on `src/fl-framework.ts`, which exposes the framework core plus feature namespaces such as `event`, `fsm`, `procedure`, `asset`, `ui`, `Entity`, `net`, `http`, `localization`, and `mvvm`.

Network-related advanced extension points are now also grouped under `net.adapter`, so engine adapters and protocol extensions can depend on a clearer low-level boundary instead of scattering direct dependencies across internal network implementation types.

## Modules

The top-level package currently includes these module areas:

| Module | Location | Purpose |
| --- | --- | --- |
| Base/Core | `src/base` | Module lifecycle, launch flow, reference pool, shared runtime primitives |
| Event | `src/event` | Event subscription, dispatch, and event args |
| FSM | `src/fsm` | Finite state machine support |
| Procedure | `src/procedure` | Procedure flow built on FSM |
| Task | `src/task` | Async task orchestration utilities |
| Asset | `src/asset` | Engine-agnostic asset loading abstractions |
| Object Pool | `src/object-pool` | Reusable object pool support |
| Entity | `src/entity` | Entity grouping, lifecycle, and creation flow |
| UI | `src/ui` | UI grouping, open/close flow, and display config |
| Network | `src/network` | Channels, handlers, sockets, request/response flow, decorators |
| HTTP | `src/http` | HTTP request abstractions |
| Localization | `src/localization` | Language enum, localization module, helper hook |
| MVVM | `src/mvvm` | Reactive MVVM-facing APIs |
| Helper | `src/helper` | Shared helpers such as zip support |
| Util | `src/util` | Queue, stack, linked list, UUID, and similar utilities |

## Install

```bash
npm install
```

This installs TypeScript, Gulp, TypeDoc, `protobufjs`, and the rest of the package dependencies used by the framework build pipeline.

## Build

```bash
npm run build
```

Runs `tsc` and performs the plain TypeScript build.

```bash
npm run build-script
```

Runs the release build pipeline defined in `gulpfile.js`. This flow compiles sources into `build/`, bundles `dist/fl-framework.mjs`, creates `dist/fl-framework.min.mjs`, emits `dist/fl-framework.d.ts`, and regenerates API docs.

Profile-specific artifacts are also preserved under `dist/profiles/<profile>/`, while the latest built profile is mirrored back to the root `dist/` directory for package publishing compatibility.

```bash
npm run build-script:release
```

Builds `core`, `unity`, `godot`, `all`, and `cocos` sequentially, preserves all profile outputs under `dist/profiles/`, and restores the root `dist/` directory to the default `cocos` profile at the end.

When using the release build, a machine-readable manifest is also emitted at `dist/profiles/manifest.json`, including file sizes and `sha256` hashes for each profile's main artifacts plus the current root `dist/` publish artifacts.

## Docs

```bash
npm run docs:api
```

Generates API documentation with TypeDoc into `docs/api`.

```bash
npm run docs:all
```

Currently aliases `npm run docs:api`.

Existing documentation locations:

- `docs/api/index.html`: generated API reference
- `docs/FL-Framework-Documentation.md`: repository-level architecture notes
- `docs/engine-bootstrap-templates.zh-CN.md`: Chinese guide for engine bootstrap templates
- `docs/network-adapter-migration.md`: network adapter migration guidance
- `docs/public-api-compatibility-policy.md`: public API compatibility policy
- `docs/localization-compatibility-note.md`: localization spelling compatibility note

## Examples

Repository-hosted engine integration examples now live under `examples/`.

Current example baseline:

- `examples/unity/puerts-start-template`: Unity + Puerts host-project baseline copied into the repository for ongoing `fl-framework` integration work

The example directory intentionally excludes generated Unity folders such as `Library` and `Logs`, so the project stays versionable and can be opened locally after Unity regenerates those caches.

## Protobuf Extension

Built-in protobuf network support is provided under `src/network/extensions/protobuf`.

Included pieces:

- `ProtobufNetworkChannelHelper`
- `ProtobufMessageSendHandler`
- `ProtobufMessageReceiveHeaderHandler`
- `ProtobufMessageReceiveBodyHandler`

The protobuf helper is designed around `protobufjs` JSON descriptors:

1. Create and register a network channel helper based on `ProtobufNetworkChannelHelper`.
2. Call `initProtocol(pbJson)` with your generated protobuf JSON namespace.
3. Ensure your protocol defines a `MessageEnum` enum so command ids can map to message names.
4. Use the exported `net.protobuf` entry from `src/network/index.ts` when wiring the channel.

This extension is part of the framework package; project-specific message schemas and enum conventions remain application-owned.

## Localization Status

Localization support is now available as a lightweight core module in `src/localization`.

Current scope:

- `LocalizationModule` for in-memory text registration, lookup, and formatting
- `LanguageType` enum for supported language identifiers
- `ILocalizationHelper` hook for reading the host system language
- `languageChangedEvent` for language-switch notifications
- `ILocalizationSource` for async text loading
- `ILocalizationStorage` for language persistence
- `JsonLocalizationSource` as a JSON-backed sample loader
- `RemoteLocalizationSource` as an HTTP-backed sample loader
- `BrowserLocalizationStorage` as a browser/localStorage sample persistence adapter
- Fallback-language resolution
- Positional and named placeholder formatting

What still belongs to the host project:

- translation table loading
- engine/UI refresh behavior after language switches

The framework now provides extension seams for both text loading and language persistence. The bundled source/storage classes are reference implementations that can be used directly in web targets or replaced by project-specific adapters.

## Adapter Template Location

This repository now includes starter adapter templates at:

- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`

Current template coverage:

- adapter bootstrap entry
- asset helper skeleton
- UI helper / group helper skeleton
- UI ctrl base skeleton
- entity helper / group helper skeleton
- entity base skeleton
- network bootstrap/helper skeleton with codec seam
- per-engine README

These templates are intentionally skeletons, not production adapters. They show where to bind asset/UI/entity/network helpers and where engine-specific ownership should remain in the host project.

## Repository Outputs

Release artifacts are published from `dist/`:

- `dist/fl-framework.mjs`
- `dist/fl-framework.min.mjs`
- `dist/fl-framework.d.ts`
- `dist/types/**/*`

Profile-isolated build outputs are also available under:

- `dist/profiles/core/**/*`
- `dist/profiles/cocos/**/*`
- `dist/profiles/unity/**/*`
- `dist/profiles/godot/**/*`
- `dist/profiles/all/**/*`

## Notes For External Integration

- The package is published as an ESM-first TypeScript library.
- Engine-specific code should stay outside the framework core and be connected through helpers/adapters.
- The generated API docs are configured from `typedoc.json` and use `src/fl-framework.ts` as the single public entry point.
