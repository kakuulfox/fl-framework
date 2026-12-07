<div align="center">

# FL-Framework

**One Engine-Agnostic TypeScript Core · Ship Commercial Games Across Cocos, Godot, Unity & MiniGames**

[![Version](https://img.shields.io/badge/version-v1.5.0-2563eb.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8%20Strict-3178c6.svg?logo=typescript&logoColor=white)](tsconfig.json)
[![Zero Eval](https://img.shields.io/badge/MiniGame%20Audit-0%20eval%20%2F%200%20Function-059669.svg)](#on-demand-subpaths)
[![Tests](https://img.shields.io/badge/regression-200%2B%20passed-10b981.svg)](#verification-gates--ci)

[![Cocos Creator](https://img.shields.io/badge/Cocos%20Creator-3.8%2B-55c2e6.svg)](adapter/cocos/README.md)
[![Godot 4](https://img.shields.io/badge/Godot%204-GodotJS-478cbf.svg?logo=godotengine&logoColor=white)](adapter/godot/README.md)
[![Unity](https://img.shields.io/badge/Unity-PuerTS-000000.svg?logo=unity&logoColor=white)](adapter/unity/README.md)
[![MiniGame](https://img.shields.io/badge/MiniGame-WeChat%20%7C%20Douyin%20%7C%20Alipay%20%7C%20QuickGame-07c160.svg?logo=wechat&logoColor=white)](#4-minigame-hosts-one-line-setup)
[![CNB](https://img.shields.io/badge/CNB-Primary-f97316.svg)](https://cnb.cool/godmud-2026/fl-framework)
[![GitHub](https://img.shields.io/badge/GitHub-Mirror-181717.svg?logo=github&logoColor=white)](https://github.com/kakuulfox/fl-framework)

<br />

[Quick Start](#-quick-start) · [Architecture](#️-architecture) · [Engine Integration](#-multi-engine--minigame-integration) · [Module Guide](#-module-practical-guide) · [CLI Toolchain](#️-cli-toolchain) · [Best Practices](#-best-practices) · [Docs Hub](docs/README.md)

<br />

[简体中文](README.md) | **English**

</div>

---

## 📖 Overview

When shipping commercial client games, what slows teams down is rarely coding a single skill or UI screen — it is rebuilding and debugging the underlying runtime plumbing across projects and engines:

- Switching engines (`Cocos` -> `Godot` or `Unity PuerTS`) forces rewriting UI stacks, RPC networking, config tables, red-dots, tutorials, and save systems from scratch.
- MiniGame platform review rejects builds because `protobufjs` or reactive libraries generate dynamic code via `eval` or `new Function`.
- Overlapping popups leak input events, long inventory lists drop frames, and forgotten async asset handles cause memory bloat.
- App crashes corrupt local save files, or players trivially edit plain-text `LocalStorage` values.

**`fl-framework` solves all of these out of the box with an engine-agnostic, strictly typed (`strictNullChecks: true`), `O(1)` / near-zero-GC TypeScript runtime core**, delivered via **5 isolated build profiles** and **6 zero-bloat subpaths** for **Cocos Creator 3.8+**, **Godot 4 (GodotJS)**, **Unity (PuerTS)**, and **MiniGame** hosts (`wx` / `tt` / `my` / `qg`).

| Pain Points You Would Otherwise DIY | What FL-Framework Delivers Out of the Box |
| :--- | :--- |
| **Rewriting core systems per engine** | Pure TS core + thin Cocos / Godot / Unity / MiniGame adapters; gameplay & flow logic stays 100% portable |
| **MiniGame review rejections (`eval`)** | Automated `check:no-eval` artifact gate; pure-closure `fl-framework/protobuf` & `mvvm` (**0 `eval` / 0 `Function`**) |
| **Popup chaos & laggy long lists** | 5-layer UI stack (`Page`/`HUD`/`Popup`/`Overlay`/`Toast`), page router, screenshot-freeze modal coordinator & `VirtualListController` (**17.3x** faster) |
| **Memory leaks from async assets** | `O(1)` ref-counted handles + `FLAssetScope` automatic owner-bound release + low-memory cleanup + graph diagnostics |
| **Corrupted or tampered save files** | `ResilientStorageBackend` with **A/B dual-slot crash recovery** + key-bound **`HMAC-SHA256` tamper protection** |
| **Broken config tables & live patches** | `fl-framework/datatable` with offline CSV/TSV compiler, `O(1)` indexes (**20M+ ops/s**), foreign-key validation & transactional `applyHotPatch` |
| **Reinventing hot-update per platform** | `fl-framework/hot-update` unified differential manifest planner, MD5 resumable downloads & boot auto-rollback across Cocos, Godot (`.pck`) & Unity |
| **Frame spikes from GC allocations** | Ring-buffer `Queue`, LIFO `ReferencePool` (`0 B/op`, **4.96x**), free-stack `ObjectPool` (**48.1x**), owner-indexed `EventPool` (`0 B/op`) |

---

## 🚀 Quick Start

### 1. Installation & Project Scaffolding

#### Option A: Scaffold a Commercial Starter Project (Recommended for New Games)

```bash
git clone https://github.com/kakuulfox/fl-framework.git
cd fl-framework
npm ci && npm run build-script:release

# Scaffold a ready-to-run Cocos / Godot / Unity project
npx fl-framework create --engine cocos --name my-rpg-game --target ../my-rpg-game
# Also supports: --engine godot | --engine unity
```

#### Option B: Sync Prebuilt Profile Bundles into an Existing Project

```bash
# Auto-detects Cocos, Godot, or Unity and copies the matching isolated profile & clean .d.ts
npx fl-framework sync --target /path/to/your-game-project
```

#### Option C: Install via NPM

```bash
npm install git+https://github.com/kakuulfox/fl-framework.git
```

### 2. First 30-Second Example

```ts
import {
    FLFrameworkLaunch,
    event,
    GameEventArgs,
    ReferencePool,
    TimerModule,
    StorageModule,
    ui
} from "fl-framework";

const EVT_PLAYER_LEVEL_UP = Symbol("EVT_PLAYER_LEVEL_UP");

class PlayerLevelUpEventArgs extends GameEventArgs {
    public level = 1;
    public get id(): symbol {
        return EVT_PLAYER_LEVEL_UP;
    }
    public override clear(): void {
        this.level = 1;
    }
}

const eventModule = FLFrameworkLaunch.getModule(event.EventModule);
const timerModule = FLFrameworkLaunch.getModule(TimerModule);
const storageModule = FLFrameworkLaunch.getModule(StorageModule);
const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);

const owner = {};
eventModule.subscribe(EVT_PLAYER_LEVEL_UP, (_sender, e: PlayerLevelUpEventArgs) => {
    storageModule.setJson("player_profile", { level: e.level });
}, owner);

const args = ReferencePool.acquire(PlayerLevelUpEventArgs);
args.level = 10;
eventModule.fireNow(this, args); // Automatically recycled to ReferencePool

await uiModule.pushPageAsync(1001);
await timerModule.waitSeconds(1.5);

// Clean up all subscriptions and timers bound to owner in O(K)
eventModule.unsubscribeByOwner(owner);
timerModule.cancelByOwner(owner);
```

---

## 🏗️ Architecture

### Core Modules (`import { ... } from "fl-framework"`)

| Module / Namespace | Priority | Highlights |
| :--- | :---: | :--- |
| `FLFrameworkLaunch` | — | Module registry, priority-ordered `update(dt, realDt)`, and reverse-order `shutdown()` |
| `event` (`EventModule`) | `100` | Pooled event bus with idempotent disposer return & `O(K)` `unsubscribeByOwner(owner)` |
| `objectPool` | `90` | `O(1)` keyed reusable instance pools with capacity, lock, priority, and expire eviction |
| `FsmModule` / `ProcedureModule` | `60` / `-10` | Zero-allocation finite state machine and high-level game procedure orchestration |
| `TimerModule` (`timer`) | `50` | Frame-driven timers (`once`, `loop`, `repeat`, `countdown`, `waitSeconds`), group `timeScale` & unscaled clock |
| `AudioModule` (`audio`) | `0` | 5-bus mixer (`Master`/`BGM`/`SFX`/`Voice`/`UI`), BGM stack & crossfade, voice ducking, SFX cooldown/priority |
| `FLAssetModule` (`asset`) | `0` | `O(1)` ref-counted asset/bundle ownership, `FLAssetScope` retention, low-memory cleanup & leak snapshots |
| `UIModule` (`ui`) | `0` | 5-layer stack, page router (`pushPage`/`popPage`), modal/screenshot-freeze coordinator & `VirtualListController` |
| `EntityModule` (`Entity`) | `0` | Pooled entity groups, parent/child attach-detach hierarchy & entity-scoped asset retention |
| `NetworkModule` (`net`) | `0` | `WebSocket` & `Stream` channels (`LengthPrefixedPacketFramer`), `sequence` RPC, heartbeat & reconnect policy |
| `HttpModule` (`http`) | `0` | Pluggable HTTP client with in-flight deduplication, retry, abort & bounded FIFO cache |
| `StorageModule` (`storage`) | `0` | Scoped KV/JSON (`global`/`account`/`role`) + `ResilientStorageBackend` (A/B crash recovery & HMAC-SHA256) |
| `RedDotModule` (`redDot`) | `0` | Depth-bucketed single-wave hierarchical red-dot tree |
| `GuideModule` (`guide`) | `0` | Condition-gated tutorial state machine with persistence |
| `LocalizationModule` | `0` | Fallback chains, positional/named formatting & async dictionary loaders |
| `RuntimeDiagnosticsModule` | `0` | Aggregated runtime snapshots and zero-overhead profiler trace hooks |

### On-Demand Subpaths

| Subpath | Minified Size | Highlights |
| :--- | :---: | :--- |
| `fl-framework/minigame` | **~7.8 KB** | WeChat (`wx`) / Douyin (`tt`) / Alipay (`my`) / QuickGame (`qg`) HTTP, multi-instance `SocketTask`, `StorageSync` & lifecycle binder |
| `fl-framework/datatable` | **~9.0 KB** | Typed read-only `DataTable` & `DataTableModule` (`O(1)` primary/unique/group indexes, foreign-key validation, transactional `applyHotPatch`) |
| `fl-framework/mvvm` | **~66.9 KB** | Reactive `observable` / `computed` / `autorun` / `MVVMViewBinder` (**0 `new Function`**) |
| `fl-framework/protobuf` | **~75.2 KB** | `protobufjs/light` + pure-closure reflection codec (**0 `eval` / 0 `Function`**, 100% MiniGame review-safe) |
| `fl-framework/hot-update` | **~22–88 KB** | Differential manifest planner, MD5 resumable downloads, boot auto-rollback + Cocos / Godot (`.pck`) / Unity backends |
| `fl-framework/profiler` | **~134.3 KB** | In-game mobile HUD & multi-tab diagnostic console |
| `fl-framework/full` | All-in-one | Convenience entry re-exporting core + all subpaths |

---

## 🔌 Multi-Engine & MiniGame Integration

### 1. Cocos Creator 3.8+
Extend `CocosFrameworkDriver` and wire the 5 semantic UI roots (`pageRoot`, `hudRoot`, `popupRoot`, `overlayRoot`, `toastRoot`) via `this.bootstrap(...)`. See [examples/cocos/cocos-start-template](examples/cocos/cocos-start-template/README.md).

### 2. Godot 4 + GodotJS
Instantiate `GodotFrameworkDriver` with structural node interfaces (zero global `declare module "godot"` pollution) and wire `closeTopmostResponsiveGodotUI("escape")`. See [examples/godot/godot-start-template](examples/godot/godot-start-template/README.zh-CN.md).

### 3. Unity + PuerTS
Instantiate `UnityFrameworkDriver` in PuerTS TypeScript entry and connect your `Resources` / `Addressables` bridge. See [examples/unity/puerts-start-template](examples/unity/puerts-start-template/README.md).

### 4. MiniGame Hosts (One-Line Setup)

```ts
import { installMiniGameAdapters } from "fl-framework/minigame";

// Automatically detects wx / tt / my / qg; safely no-ops in Web / Native environments
installMiniGameAdapters();
```

---

## 📦 Module Practical Guide

### Strongly-Typed Config Tables & Live Hot-Patching (`fl-framework/datatable`)

```ts
import { FLFrameworkLaunch } from "fl-framework";
import { DataTableModule, type DataTableSchema } from "fl-framework/datatable";

interface ItemRow {
    readonly id: number;
    readonly code: string;
    readonly quality: number;
}

const ItemSchema: DataTableSchema<ItemRow, number> = {
    name: "Item",
    primaryKey: "id",
    uniqueIndexes: { byCode: (r) => r.code },
    groupIndexes: { byQuality: (r) => r.quality }
};

const tables = FLFrameworkLaunch.getModule(DataTableModule);
tables.registerLoader(ItemSchema, () => fetch("/tables/Item.json").then((r) => r.text()));
await tables.preloadTablesAsync();
tables.validateAllOrThrow();

const itemTable = tables.getTableOrThrow<ItemRow>("Item");
const sword = itemTable.getOrThrow(1001);
const epics = itemTable.getByGroupIndex("byQuality", 4);

// Atomic shadow-validated live hot patch
tables.applyHotPatch({ Item: patchedJsonPayload }, { version: "1.5.1" });
```

### Crash-Safe Dual-Slot & Anti-Tamper Save Storage (`ResilientStorageBackend`)

```ts
import {
    FLFrameworkLaunch,
    StorageModule,
    StorageScopeType,
    BrowserLocalStorageBackend,
    ResilientStorageBackend
} from "fl-framework";

const storage = FLFrameworkLaunch.getModule(StorageModule);
storage.setBackend(new ResilientStorageBackend(new BrowserLocalStorageBackend(), {
    secret: "your-hmac-secret-v1",
    enableDualSlotBackup: true
}));

storage.setDefaultScope({ scope: StorageScopeType.Role, accountId: "u1001", roleId: "r01" });
storage.setJson("wallet", { gold: 9500 });
```

### 5-Bus Audio Mixer with BGM Stack & Voice Ducking (`AudioModule`)

```ts
import { FLFrameworkLaunch, AudioModule } from "fl-framework";

const audio = FLFrameworkLaunch.getModule(AudioModule);
audio.playBgm("bgm/main_city", { fadeInSeconds: 1.0 });
audio.pushBgm("bgm/boss_fight", { crossfadeSeconds: 0.8 });
// Later when boss fight ends:
audio.popBgm(1.0);
audio.playVoice("voice/story_01", { duckBgmFactor: 0.3 });
audio.playSfx("sfx/hit", { cooldownSeconds: 0.05, priority: 10 });
```

---

## 🛠️ CLI Toolchain

```bash
npx fl-framework info
npx fl-framework create --engine <cocos|godot|unity> --name <game-name> --target <new-dir>
npx fl-framework sync --target <project-dir> [--profile auto|cocos|godot|unity|core] [--check]
npx fl-framework gen-table --src ./design/csv --out-json ./assets/tables --out-ts ./src/gen/tables.ts
npx fl-framework manifest --src ./build/remote --out ./build/manifests --version 1.5.1 --url https://cdn.example.com/v1.5.1/
```

---

## 💡 Best Practices

- ✅ **Import only from public package entries** (`"fl-framework"`, `"fl-framework/datatable"`, `"fl-framework/protobuf"`), never internal `src/**` paths.
- ✅ **Bind dynamic assets to `FLAssetScope`** so closing a UI screen or destroying an entity releases all transient textures/prefabs automatically.
- ✅ **Pass `owner` (`this`) to `eventModule.subscribe` and `timerModule` calls**, and invoke `unsubscribeByOwner(this)` / `cancelByOwner(this)` on teardown — never use raw `setTimeout` for gameplay logic.
- ✅ **Acquire high-frequency `GameEventArgs` from `ReferencePool`** to maintain steady-state zero-GC frame updates.

---

## Verification Gates & CI

```bash
npm run check:jsdoc
npm run check:adapter
npm run typecheck && npm run typecheck:test
npm run test:regression
npm run build-script:release
npm run check:no-eval
npm run check:release-profiles
npm run bench -- --check
npm run check:cocos-template
npm run check:godot-commercial
npm run check:unity-template
```

---

## 📚 Documentation & Links

- **[Documentation Hub (`docs/README.md`)](docs/README.md)**
- **[Project Integration Guide (zh-CN)](docs/project-usage-guide.zh-CN.md)**
- **[Full Architecture & API Guide (zh-CN)](docs/FL-Framework-Documentation.md)**
- **[Build Profiles & Tree-Shaking Guide](docs/build-profiles.zh-CN.md)**
- **[Cross-Engine Hot-Update Guide](docs/hot-update-integration-guide.zh-CN.md)**
- **[Generated TypeDoc Reference (`docs/api/index.html`)](docs/api/index.html)**
- **[Changelog (`CHANGELOG.md`)](CHANGELOG.md)** · **[MIT License](LICENSE)**
