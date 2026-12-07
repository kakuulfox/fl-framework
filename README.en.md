<div align="center">

# FL-Framework

[![Version](https://img.shields.io/badge/version-v1.5.1-2563eb.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg?logo=typescript&logoColor=white)](tsconfig.json)
[![Cocos Creator](https://img.shields.io/badge/Cocos%20Creator-3.8%2B-55c2e6.svg)](adapter/cocos/README.md)
[![Godot](https://img.shields.io/badge/Godot-4.2%2B%20(GodotJS)-478cbf.svg?logo=godotengine&logoColor=white)](adapter/godot/README.md)
[![Unity](https://img.shields.io/badge/Unity-2021.3%2B%20(PuerTS)-000000.svg?logo=unity&logoColor=white)](adapter/unity/README.md)

[Quick Start](#quick-start) · [Engine Integration](#engine-integration) · [Usage Examples](#usage-examples) · [CLI](#cli) · [Architecture](#architecture) · [Documentation](docs/README.md) · [Online API](https://kakuulfox.github.io/fl-framework/api/)

[简体中文](README.md) | **English**

</div>

---

## Overview

`fl-framework` is an engine-agnostic, modular TypeScript game client framework with host adapters for **Cocos Creator**, **Godot (GodotJS)**, **Unity (PuerTS)**, and **MiniGame** platforms (WeChat / Douyin / Alipay / QuickGame).

The core package (`strictNullChecks: true`) provides module scheduling, event pool, reference pool, object pool, FSM, procedure control, ref-counted asset & scope management, 5-layer UI stack & virtual list, entity management, WebSocket/stream RPC & HTTP, scoped storage, frame timers, 5-bus audio mixer, red-dot tree, tutorial guide, and localization. Heavy or host-specific extensions (`datatable`, `protobuf`, `mvvm`, `hot-update`, `minigame`, `profiler`) are distributed as standalone subpaths.

### Features

- **Decoupled Core & Adapters**: Gameplay and state logic depend only on TypeScript interfaces; engine rendering, node hierarchy, and platform I/O live in `adapter/*`.
- **5 Isolated Build Profiles**: Builds `core`, `cocos`, `godot`, `unity`, and `all` separately with isolated `.d.ts` bundles free of host global type leakage.
- **Dual Output Formats**: Ships single-file `.mjs` / `.min.mjs` bundles alongside modular `esm/` output wired to the `"bundler"` export condition for tree-shaking.
- **Zero Dynamic Code Generation**: Neither the core nor any subpath (`protobuf`, `mvvm`, etc.) uses `eval` or `new Function`.
- **Built-in CLI**: Includes `fl-framework` commands for project scaffolding, profile bundle syncing, offline config table compilation, and hot-update manifest generation.

### Requirements

- **Node.js**: `18.0+` (`20 LTS` recommended)
- **TypeScript**: `5.0+`
- **Supported Hosts**: Cocos Creator `3.8+`, Godot `4.2+` (GodotJS), Unity `2021.3+` (PuerTS), Web / Node.js, MiniGame (`wx` / `tt` / `my` / `qg`)

---

## Quick Start

### Installation

1. **Scaffold a starter project via CLI**:
   ```bash
   git clone https://github.com/kakuulfox/fl-framework.git
   cd fl-framework
   npm ci && npm run build-script:release

   npx fl-framework create --engine cocos --name my-game --target ../my-game
   # --engine options: cocos | godot | unity
   ```

2. **Sync prebuilt profile artifacts into an existing project**:
   ```bash
   npx fl-framework sync --target /path/to/your-project
   ```

3. **Install via NPM**:
   ```bash
   npm install git+https://github.com/kakuulfox/fl-framework.git
   ```

### Basic Usage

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
eventModule.fireNow(this, args);

await uiModule.pushPageAsync(1001);
await timerModule.waitSeconds(1.0);

eventModule.unsubscribeByOwner(owner);
timerModule.cancelByOwner(owner);
```

---

## Engine Integration

Each engine adapter provides a `Driver` handling `bootstrap(options)`, per-frame `update(dt, realDt)`, and `shutdown()`:

- **Cocos Creator 3.8+**: Extend `CocosFrameworkDriver` and pass UI layer roots (`pageRoot`, `hudRoot`, `popupRoot`, `overlayRoot`, `toastRoot`). See [adapter/cocos/README.md](adapter/cocos/README.md) and [examples/cocos/cocos-start-template](examples/cocos/cocos-start-template/README.md).
- **Godot 4 + GodotJS**: Use `GodotFrameworkDriver` and `closeTopmostResponsiveGodotUI`. See [adapter/godot/README.md](adapter/godot/README.md) and [examples/godot/godot-start-template](examples/godot/godot-start-template/README.zh-CN.md).
- **Unity + PuerTS**: Use `UnityFrameworkDriver` with a `Resources` / `Addressables` bridge. See [adapter/unity/README.md](adapter/unity/README.md) and [examples/unity/puerts-start-template](examples/unity/puerts-start-template/README.md).
- **MiniGame Hosts**:
  ```ts
  import { installMiniGameAdapters } from "fl-framework/minigame";

  installMiniGameAdapters();
  ```

---

## Usage Examples

### Config Tables & Hot Patching (`fl-framework/datatable`)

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
const qualityItems = itemTable.getByGroupIndex("byQuality", 4);

tables.applyHotPatch({ Item: patchedJsonPayload }, { version: "1.5.1" });
```

### Scoped & Dual-Slot Signed Storage (`StorageModule`)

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
    secret: "hmac-signing-key",
    enableDualSlotBackup: true
}));

storage.setDefaultScope({ scope: StorageScopeType.Role, accountId: "u1001", roleId: "r01" });
storage.setJson("wallet", { gold: 9500 });
```

### Audio Mixer (`AudioModule`)

```ts
import { FLFrameworkLaunch, AudioModule } from "fl-framework";

const audio = FLFrameworkLaunch.getModule(AudioModule);
audio.playBgm("bgm/main_city", { fadeInSeconds: 1.0 });
audio.pushBgm("bgm/boss_battle", { crossfadeSeconds: 0.8 });
audio.popBgm(0.8);
audio.playVoice("voice/dialog_01", { duckBgmFactor: 0.3 });
audio.playSfx("sfx/hit", { cooldownSeconds: 0.05, priority: 10 });
```

---

## CLI

```bash
npx fl-framework info
npx fl-framework create --engine <cocos|godot|unity> --name <game-name> --target <new-dir>
npx fl-framework sync --target <project-dir> [--profile auto|cocos|godot|unity|core] [--check]
npx fl-framework gen-table --src ./design/csv --out-json ./assets/tables --out-ts ./src/gen/tables.ts
npx fl-framework manifest --src ./build/remote --out ./build/manifests --version 1.5.1 --url https://cdn.example.com/v1.5.1/
```

---

## Architecture

### Package Entries

| Entry | Contents | Minified Size |
| :--- | :--- | :---: |
| `fl-framework` | Core runtime modules + active profile engine adapter | `~185–392 KB` |
| `fl-framework/minigame` | WeChat / Douyin / Alipay / QuickGame HTTP, SocketTask, StorageSync & lifecycle | `~7.8 KB` |
| `fl-framework/datatable` | `DataTable`, `DataTableModule`, `O(1)` indexes, foreign-key validation & `applyHotPatch` | `~9.0 KB` |
| `fl-framework/mvvm` | `observable`, `computed`, `autorun`, `MVVMDataBase`, `MVVMViewBinder` | `~66.9 KB` |
| `fl-framework/protobuf` | `protobufjs/light` + closure-based reflection codec | `~75.2 KB` |
| `fl-framework/hot-update` | Manifest diffing, resumable downloads, sliding-window speed/ETA, boot rollback & engine backends | `~22–88 KB` |
| `fl-framework/profiler` | In-game HUD, diagnostic console & extensible `RuntimeCommandRegistry` (`"commands"` panel) | `~136 KB` |
| `fl-framework/full` | Aggregated entry re-exporting core + all subpaths | All-in-one |

### Build & Verification Commands

```bash
npm run build-script:release
npm run typecheck && npm run typecheck:test
npm run check:jsdoc
npm run check:adapter
npm run check:no-eval
npm run check:release-profiles
npm run test:regression
npm run bench -- --check
npm run check:cocos-template
npm run check:godot-commercial
npm run check:unity-template
```

---

## Documentation & Links

- [Documentation Index (`docs/README.md`)](docs/README.md)
- [Project Integration Guide (zh-CN)](docs/project-usage-guide.zh-CN.md)
- [Architecture & Module API Reference (zh-CN)](docs/FL-Framework-Documentation.md)
- [Build Profiles Guide](docs/build-profiles.zh-CN.md)
- [Hot-Update Integration Guide](docs/hot-update-integration-guide.zh-CN.md)
- [Online TypeDoc API Reference](https://kakuulfox.github.io/fl-framework/api/) (local output: `docs/api/index.html`)
- [Changelog (`CHANGELOG.md`)](CHANGELOG.md) · [MIT License](LICENSE)
