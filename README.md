<div align="center">

# FL-Framework

[![Version](https://img.shields.io/badge/version-v1.5.1-2563eb.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg?logo=typescript&logoColor=white)](tsconfig.json)
[![Cocos Creator](https://img.shields.io/badge/Cocos%20Creator-3.8%2B-55c2e6.svg)](adapter/cocos/README.md)
[![Godot](https://img.shields.io/badge/Godot-4.2%2B%20(GodotJS)-478cbf.svg?logo=godotengine&logoColor=white)](adapter/godot/README.md)
[![Unity](https://img.shields.io/badge/Unity-2021.3%2B%20(PuerTS)-000000.svg?logo=unity&logoColor=white)](adapter/unity/README.md)

[快速开始](#快速开始) · [多端接入](#多端接入) · [模块示例](#模块示例) · [CLI 工具](#cli-工具) · [架构概览](#架构概览) · [文档目录](docs/README.md) · [在线 API](https://kakuulfox.github.io/fl-framework/api/)

**简体中文** | [English](README.en.md)

</div>

---

## 项目简介

`fl-framework` 是一个与具体游戏引擎解耦的模块化 TypeScript 游戏客户端框架，面向 **Cocos Creator**、**Godot (GodotJS)**、**Unity (PuerTS)** 与 **小游戏宿主**（微信 / 抖音 / 支付宝 / 快游戏）提供统一的业务运行时接口。

框架核心采用纯 TypeScript 编写（开启 `strictNullChecks: true`），包含模块调度、事件池、引用池、对象池、有限状态机、流程控制、资源与作用域管理、五层 UI 与虚拟列表、实体管理、网络与 HTTP、分级本地存储、帧定时器、多总线音频、红点、新手引导与多语言等模块；配表、Protobuf 编解码、MVVM、热更新、小游戏宿主桥接与运行时监控面板作为独立子包按需引入。

### 功能特性

- **引擎无关核心与隔离适配层**：核心层不依赖具体引擎 API，宿主渲染、节点挂载与平台 I/O 由 `adapter/*` 承载。
- **5 套独立构建 Profile**：按 `core`、`cocos`、`godot`、`unity`、`all` 输出隔离产物与独立 `.d.ts` 类型声明，避免跨引擎全局类型混入。
- **双形态产物与按需子路径**：同时输出单文件 `.mjs` / `.min.mjs` 与支持打包器 `"bundler"` 条件摇树的 `esm/` 目录；重型模块通过 `fl-framework/<subpath>` 按需加载。
- **无动态代码生成**：核心与全部子包（含 `fl-framework/protobuf` 与 `fl-framework/mvvm`）均不使用 `eval` 或 `new Function`，满足各小游戏宿主审核要求。
- **配套命令行工具**：内置 `fl-framework` CLI，支持工程模板初始化、Profile 产物同步、离线配置表编译与热更新清单生成。

### 环境要求

- **Node.js**：`18.0` 及以上（推荐 `20 LTS`）
- **TypeScript**：`5.0` 及以上
- **支持宿主**：Cocos Creator `3.8+`、Godot `4.2+` (GodotJS)、Unity `2021.3+` (PuerTS)、Web / Node.js、微信 / 抖音 / 支付宝 / 快游戏

---

## 目录

- [快速开始](#快速开始)
- [多端接入](#多端接入)
- [模块示例](#模块示例)
  - [流程管理 (ProcedureModule)](#1-流程管理-proceduremodule)
  - [UI 与虚拟列表 (UIModule)](#2-ui-与虚拟列表-uimodule)
  - [资源与作用域 (FLAssetModule)](#3-资源与作用域-flassetmodule)
  - [事件系统 (EventModule)](#4-事件系统-eventmodule)
  - [网络与 HTTP (NetworkModule & HttpModule)](#5-网络与-http-networkmodule--httpmodule)
  - [静态配置表 (DataTableModule)](#6-静态配置表-datatablemodule)
  - [本地存储 (StorageModule)](#7-本地存储-storagemodule)
  - [音频管理 (AudioModule)](#8-音频管理-audiomodule)
  - [帧定时器 (TimerModule)](#9-帧定时器-timermodule)
  - [MVVM / 红点 / 多语言](#10-mvvm--红点--多语言)
  - [热更新 (FLHotUpdateService)](#11-热更新-flhotupdateservice)
- [CLI 工具](#cli-工具)
- [架构概览](#架构概览)
- [平台与构建矩阵](#平台与构建矩阵)
- [使用约定](#使用约定)
- [构建与测试命令](#构建与测试命令)
- [文档与资源](#文档与资源)
- [开源协议](#开源协议)

---

## 快速开始

### 安装

任选以下方式接入：

1. **使用 CLI 初始化启动模板工程**：
   ```bash
   git clone https://cnb.cool/godmud-2026/fl-framework.git
   cd fl-framework
   npm ci && npm run build-script:release

   npx fl-framework create --engine cocos --name my-game --target ../my-game
   # --engine 可选: cocos | godot | unity
   ```

2. **将构建产物同步到已有工程**：
   ```bash
   # 自动识别目标工程类型（Cocos / Godot / Unity）并同步对应 Profile 产物与 .d.ts
   npx fl-framework sync --target /path/to/your-project
   ```

3. **通过 NPM 安装**：
   ```bash
   npm install git+https://cnb.cool/godmud-2026/fl-framework.git
   # 或 GitHub 镜像：
   # npm install git+https://github.com/kakuulfox/fl-framework.git
   ```

### 基础使用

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

// 订阅事件并绑定 owner
const owner = {};
eventModule.subscribe(EVT_PLAYER_LEVEL_UP, (_sender, e: PlayerLevelUpEventArgs) => {
    storageModule.setJson("player_profile", { level: e.level });
}, owner);

// 通过引用池获取事件参数并派发
const args = ReferencePool.acquire(PlayerLevelUpEventArgs);
args.level = 10;
eventModule.fireNow(this, args);

// 打开页面与等待帧时钟
await uiModule.pushPageAsync(1001);
await timerModule.waitSeconds(1.0);

// 按 owner 清理已注册的事件与定时器
eventModule.unsubscribeByOwner(owner);
timerModule.cancelByOwner(owner);
```

---

## 多端接入

各引擎统一通过对应 `Driver` 完成模块初始化、每帧驱动（`update`）与销毁（`shutdown`）。

### Cocos Creator 3.8+

```ts
import { _decorator, Node } from "cc";
import { CocosFrameworkDriver, ProcedureModule } from "fl-framework";
import { installRuntimeProfiler } from "fl-framework/profiler";

const { ccclass, property } = _decorator;

@ccclass("GameEntry")
export class GameEntry extends CocosFrameworkDriver {
    @property(Node) pageRoot!: Node;
    @property(Node) hudRoot!: Node;
    @property(Node) popupRoot!: Node;
    @property(Node) overlayRoot!: Node;
    @property(Node) toastRoot!: Node;
    @property(Node) entityRoot!: Node;

    start(): void {
        const ctx = this.bootstrap({
            uiRoot: this.pageRoot,
            pageRoot: this.pageRoot,
            hudRoot: this.hudRoot,
            popupRoot: this.popupRoot,
            overlayRoot: this.overlayRoot,
            toastRoot: this.toastRoot,
            entityRoot: this.entityRoot,
            uiConfigs: MY_UI_CONFIGS,
            entityPrefabs: MY_ENTITY_PREFABS,
            profilerModule: installRuntimeProfiler
        });

        ctx.getModule(ProcedureModule).startProcedure(BootProcedure);
    }
}
```

参考：[adapter/cocos/README.md](adapter/cocos/README.md) · [examples/cocos/cocos-start-template](examples/cocos/cocos-start-template/README.md)

### Godot 4 + GodotJS

```ts
import { GodotFrameworkDriver, closeTopmostResponsiveGodotUI } from "fl-framework";

export class MainEntry {
    private readonly _driver = new GodotFrameworkDriver();

    public ready(roots: Record<string, any>): void {
        this._driver.bootstrap({
            uiRoot: roots.pageRoot,
            hudRoot: roots.hudRoot,
            popupRoot: roots.popupRoot,
            overlayRoot: roots.overlayRoot,
            toastRoot: roots.toastRoot,
            entityRoot: roots.entityRoot,
            uiConfigs: MY_UI_CONFIGS
        });
    }

    public process(delta: number): void {
        this._driver.update(delta, delta);
    }

    public onEscapePressed(): boolean {
        return closeTopmostResponsiveGodotUI("escape");
    }

    public exitTree(): void {
        this._driver.shutdown();
    }
}
```

参考：[adapter/godot/README.md](adapter/godot/README.md) · [examples/godot/godot-start-template](examples/godot/godot-start-template/README.zh-CN.md)

### Unity + PuerTS

```ts
import { UnityFrameworkDriver } from "fl-framework";

const driver = new UnityFrameworkDriver();

export function bootstrapGame(hostRoots: any): void {
    driver.bootstrap({
        uiRoot: hostRoots.pageRoot,
        hudRoot: hostRoots.hudRoot,
        popupRoot: hostRoots.popupRoot,
        overlayRoot: hostRoots.overlayRoot,
        toastRoot: hostRoots.toastRoot,
        entityRoot: hostRoots.entityRoot,
        resourceBridge: hostRoots.resourceBridge,
        uiConfigs: MY_UI_CONFIGS
    });
}

export function tickGame(dt: number, unscaledDt: number): void {
    driver.update(dt, unscaledDt);
}

export function shutdownGame(): void {
    driver.shutdown();
}
```

参考：[adapter/unity/README.md](adapter/unity/README.md) · [examples/unity/puerts-start-template](examples/unity/puerts-start-template/README.md)

### 小游戏宿主适配

在启动阶段调用 `installMiniGameAdapters()` 即可自动探测并绑定微信（`wx`）、抖音（`tt`）、支付宝（`my`）、快游戏（`qg`）的 HTTP、多实例 WebSocket、本地存储与前后台/低内存回调；非小游戏环境下自动跳过并返回 `installed: false`。

```ts
import { installMiniGameAdapters } from "fl-framework/minigame";

installMiniGameAdapters({
    bindHttp: true,
    bindNetworkSocket: true,
    bindStorage: true,
    bindLifecycle: true
});
```

---

## 模块示例

### 1. 流程管理 (`ProcedureModule`)

```ts
import { FLFrameworkLaunch, FsmModule, ProcedureModule, procedure } from "fl-framework";

class BootProcedure extends procedure.ProcedureBase {
    public override onEnter(owner: procedure.IFsm<ProcedureModule>): void {
        this.changeState(owner, PreloadProcedure);
    }
}

class PreloadProcedure extends procedure.ProcedureBase {
    private _done = false;

    public override onEnter(): void {
        this._done = false;
        void this.loadAssets().then(() => {
            this._done = true;
        });
    }

    public override onUpdate(owner: procedure.IFsm<ProcedureModule>): void {
        if (this._done) {
            this.changeState(owner, LobbyProcedure);
        }
    }

    private async loadAssets(): Promise<void> {
        // 加载配表或首屏资源
    }
}

class LobbyProcedure extends procedure.ProcedureBase {}

const fsmModule = FLFrameworkLaunch.getModule(FsmModule);
const procedureModule = FLFrameworkLaunch.getModule(ProcedureModule);
procedureModule.initialize(fsmModule, new BootProcedure(), new PreloadProcedure(), new LobbyProcedure());
procedureModule.startProcedure(BootProcedure);
```

### 2. UI 与虚拟列表 (`UIModule`)

UI 默认分为 `Page`、`HUD`、`Popup`、`Overlay`、`Toast` 五层，支持页面路由栈、模态遮罩与下层冻结（`freezeBelow`）：

```ts
import { FLFrameworkLaunch, ui, VirtualListController } from "fl-framework";

const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);

// 页面入栈与回退
await uiModule.pushPageAsync(1001);
await uiModule.pushPageAsync(1002, { userData: { tab: "equip" } });
uiModule.popPage();

// 打开弹窗
await uiModule.openUICtrlAsync(2001, {
    userData: { itemId: 101 },
    maskPolicyOverride: { enabled: true },
    closePolicyOverride: { closeOnMaskTap: true }
});

// 关闭最上层响应返回键的界面
uiModule.closeTopmostUserClosableUICtrl("escape");

// 多列网格虚拟列表计算（同样支持单列及 itemSizeResolver 不定高模式）
const virtualList = new VirtualListController({
    items: bagItemList,
    getKey: (item) => item.uid
});
const frame = virtualList.render({
    scrollOffset: currentScrollY,
    viewportSize: 640,
    itemSize: 120,
    columns: 4,
    rowGap: 12,
    columnGap: 12,
    crossItemSize: 120,
    overscan: 2
});
```

### 3. 资源与作用域 (`FLAssetModule`)

资源按引用计数管理，支持将动态资源绑定到指定作用域（`scope`）统一释放：

```ts
import { FLFrameworkLaunch, asset } from "fl-framework";

const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);

// 异步加载预制体
const handle = await assetModule.loadPrefabAsync("ui", "prefabs/HeroCard");

// 绑定到界面作用域持有
const lease = assetModule.retainLoadedAsset(handle.asset, "scope:HeroDetailUI");

// 释放单次租约或执行低内存清理
if (lease) {
    assetModule.releaseAsset(lease);
}
assetModule.runLowMemoryCleanup("warning");
```

### 4. 事件系统 (`EventModule`)

支持下一帧队列派发（`fire`）、同步立即派发（`fireNow`）、返回退订函数以及按 `owner` 批量退订：

```ts
import { FLFrameworkLaunch, event, GameEventArgs, ReferencePool } from "fl-framework";

export const EVT_GOLD_CHANGED = Symbol("EVT_GOLD_CHANGED");

export class GoldChangedEventArgs extends GameEventArgs {
    public gold = 0;
    public get id(): symbol {
        return EVT_GOLD_CHANGED;
    }
    public override clear(): void {
        this.gold = 0;
    }
}

const eventModule = FLFrameworkLaunch.getModule(event.EventModule);

// 订阅
eventModule.subscribe(EVT_GOLD_CHANGED, (_sender, e: GoldChangedEventArgs) => {
    console.log("Gold:", e.gold);
}, this);

// 派发（派发结束后事件对象自动归还 ReferencePool）
const ev = ReferencePool.acquire(GoldChangedEventArgs);
ev.gold = 500;
eventModule.fire(this, ev);

// 按宿主批量取消订阅
eventModule.unsubscribeByOwner(this);
```

### 5. 网络与 HTTP (`NetworkModule & HttpModule`)

`NetworkModule` 支持 `WebSocketChannel` 与基于长度前缀拆包的 `StreamNetChannel`，提供 `Notify` / `Request` / `Response` / `Push` 消息模型与 `sequence` 超时 RPC；`fl-framework/protobuf` 提供基于 `protobufjs/light` 的反射编解码实现。

```ts
import { FLFrameworkLaunch, net, http } from "fl-framework";
import { protobuf } from "fl-framework/protobuf";

// WebSocket + Protobuf 通道
const netModule = FLFrameworkLaunch.getModule(net.NetworkModule);
const helper = new protobuf.ProtobufNetworkChannelHelper();
helper.initProtocol(pbJson);

const channel = netModule.createNetChannel(1, helper, 10000);
await channel.connect("wss://game.example.com/ws");
const response = await channel.sendAsync(loginRequest, 5000);

// HTTP GET 请求（内置并发相同请求合并与可选响应缓存）
const httpModule = FLFrameworkLaunch.getModule(http.HttpModule);
const data = await httpModule.get<{ version: string }>(
    "https://api.example.com/version",
    "json",
    undefined,
    8000,
    60_000
);
```

### 6. 静态配置表 (`DataTableModule`)

通过子路径 `fl-framework/datatable` 引入，支持主键、唯一二级索引、分组二级索引、跨表外键校验与影子表事务热替换：

```ts
import { FLFrameworkLaunch } from "fl-framework";
import { DataTableModule, type DataTableSchema } from "fl-framework/datatable";

interface ItemRow {
    readonly id: number;
    readonly code: string;
    readonly quality: number;
    readonly rewardGroupId: number;
}

const ItemSchema: DataTableSchema<ItemRow, number> = {
    name: "Item",
    primaryKey: "id",
    uniqueIndexes: { byCode: (r) => r.code },
    groupIndexes: { byQuality: (r) => r.quality },
    foreignKeys: [
        { targetTable: "RewardGroup", selector: (r) => r.rewardGroupId, ignoreZeroOrEmpty: true }
    ]
};

const tables = FLFrameworkLaunch.getModule(DataTableModule);
tables.registerLoader(ItemSchema, () => fetch("/tables/Item.json").then((r) => r.text()));
await tables.preloadTablesAsync();
tables.validateAllOrThrow();

const itemTable = tables.getTableOrThrow<ItemRow>("Item");
const sword = itemTable.getOrThrow(1001);
const byCode = itemTable.getByUniqueIndex("byCode", "iron_sword");
const qualityList = itemTable.getByGroupIndex("byQuality", 4);

// 事务性应用热更数据（校验不通过自动回退，不修改当前生效表）
tables.applyHotPatch({ Item: patchedJsonText }, { version: "1.5.1" });
```

### 7. 本地存储 (`StorageModule`)

支持 `Global` / `Account` / `Role` 三级命名空间隔离；可选包装 `ResilientStorageBackend` 开启主备双槽轮换备份与 `HMAC-SHA256` 签名校验：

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

storage.setDefaultScope({
    scope: StorageScopeType.Role,
    accountId: "acc_1001",
    roleId: "role_01"
});

storage.setJson("settings", { bgmVolume: 0.8 });
const settings = storage.getJson<{ bgmVolume: number }>("settings");
```

### 8. 音频管理 (`AudioModule`)

提供 `Master` / `BGM` / `SFX` / `Voice` / `UI` 五条混音通道，支持 BGM 压栈/恢复、交叉淡入淡出、语音压低 BGM（Ducking）及同名音效冷却控制：

```ts
import { FLFrameworkLaunch, AudioModule, StorageModule } from "fl-framework";

const audio = FLFrameworkLaunch.getModule(AudioModule);
audio.bindStorage(FLFrameworkLaunch.getModule(StorageModule));

audio.playBgm("bgm/main_city", { fadeInSeconds: 1.0 });
audio.pushBgm("bgm/boss_battle", { crossfadeSeconds: 0.8 });
audio.popBgm(0.8); // 恢复上一首 BGM

audio.playVoice("voice/dialog_01", { duckBgmFactor: 0.3 });
audio.playSfx("sfx/hit", { cooldownSeconds: 0.05, priority: 10 });
```

### 9. 帧定时器与客户端结算时钟 (`TimerModule & GameClock`)

`TimerModule` 由框架帧循环驱动，支持分组暂停、分组 `timeScale`、非缩放时间（`useUnscaledTime`）、倒计时与异步帧等待；`timer` 同时提供纯客户端参数化的跨日/跨周/跨月结算计算工具与单调锚定 `GameClock`（不耦合任何网络协议）：

```ts
import { FLFrameworkLaunch, TimerModule, GameClock, timer } from "fl-framework";

const timerModule = FLFrameworkLaunch.getModule(TimerModule);

timerModule.setGroupTimeScale("battle", 0.5);

timerModule.countdown(
    30,
    1.0,
    (remaining, progress) => console.log(remaining, progress),
    () => console.log("completed"),
    { useUnscaledTime: true, owner: this }
);

await timerModule.waitSeconds(0.5, { group: "battle", owner: this, resolveOnCancel: true });

// 参数化跨日/跨周计算（例如按 UTC+8 凌晨 05:00、周一为周起点结算）
const rule = { resetHour: 5, utcOffsetMinutes: 480, weekStartDay: 1 as const };
const crossedDays = timer.getCrossedResetDays(lastLoginMs, Date.now(), rule);
const nextResetSec = timer.getSecondsUntilNextDailyReset(Date.now(), rule);

// 可选单调时钟锚定（被动注入一次基准时间后跟随单调时钟推进）
const clock = new GameClock(rule);
clock.syncTimeMs(referenceTimestampMs);
```

### 10. MVVM / 红点 / 多语言

```ts
import { FLFrameworkLaunch, RedDotModule, localization } from "fl-framework";
import { observable, autorun } from "fl-framework/mvvm";

// MVVM 响应式监听
const state = observable({ hp: 100, maxHp: 100 });
const dispose = autorun(() => {
    console.log(`${state.hp}/${state.maxHp}`);
});
state.hp = 80;
dispose();

// 层级红点树
const redDot = FLFrameworkLaunch.getModule(RedDotModule);
redDot.registerLeaf("Main/Bag/Equip", () => 3);
redDot.markDirty("Main/Bag/Equip");

// 多语言文本格式化
const i18n = FLFrameworkLaunch.getModule(localization.LocalizationModule);
i18n.setLanguage(localization.LanguageType.ChineseSimplified);
```

### 11. 热更新 (`FLHotUpdateService`)

`fl-framework/hot-update` 提供统一的清单比对、断点续传、版本槽激活与连续启动失败自动回滚能力，支持 Cocos 原生/JS、Godot（`.pck` 挂载）与 Unity（PuerTS 模块覆盖 + Catalog/HybridCLR 钩子）：

```ts
import {
    applyGodotHotUpdateBoot,
    createGodotHotUpdateService,
    formatHotUpdateSpeed,
    formatHotUpdateEta
} from "fl-framework/hot-update";

// 启动阶段检查待确认版本健康计数并挂载已激活补丁
applyGodotHotUpdateBoot({ appId: "my-game", channel: "prod", maxPendingHealthBoots: 2 });

const updater = createGodotHotUpdateService({
    appId: "my-game",
    channel: "prod",
    remoteManifestUrl: "https://cdn.example.com/patch/project.manifest",
    embeddedVersion: "1.5.0"
});

updater.onProgress((p) => {
    console.log(
        `${(p.percentByBytes * 100).toFixed(1)}% · ${formatHotUpdateSpeed(p.bytesPerSecond ?? p.speedBytesPerSecond)} · 剩余 ${formatHotUpdateEta(p.etaSeconds ?? p.estimatedRemainingSeconds)}`
    );
});

const check = await updater.checkForUpdate();
if (check.hasUpdate) {
    await updater.downloadAndActivate();
}

// 首屏流程稳定后标记当前激活版本健康
await updater.markActiveVersionHealthy();
```

---

## CLI 工具

```bash
# 查看当前版本、Profile 列表与各包构建体积
npx fl-framework info

# 基于示例模板初始化新工程
npx fl-framework create --engine <cocos|godot|unity> --name <game-name> --target <new-dir>

# 自动检测工程类型并同步对应 Profile 的构建产物与类型声明
npx fl-framework sync --target <project-dir> [--profile auto|cocos|godot|unity|core] [--check]

# 将 CSV / TSV / JSON 配置表编译为 JSON 数据与 TypeScript Schema
npx fl-framework gen-table --src ./design/csv --out-json ./assets/tables --out-ts ./src/gen/tables.ts

# 扫描构建目录生成热更新清单 (version.manifest + project.manifest)
npx fl-framework manifest --src ./build/remote --out ./build/manifests --version 1.5.1 --url https://cdn.example.com/v1.5.1/
```

---

## 架构概览

### 核心模块与子包划分

| 入口路径 | 包含内容 | 压缩后体积参考 |
| :--- | :--- | :---: |
| `fl-framework` | 18 个核心模块 + 当前 Profile 对应引擎适配器 | `~185–392 KB`（视 Profile 而定，支持摇树） |
| `fl-framework/minigame` | 微信 / 抖音 / 支付宝 / 快游戏网络、存储与生命周期适配 | `~7.8 KB` |
| `fl-framework/datatable` | `DataTable`、`DataTableModule`、索引查询、外键校验与热补丁 | `~9.0 KB` |
| `fl-framework/mvvm` | `observable`、`computed`、`autorun`、`MVVMDataBase`、`MVVMViewBinder` | `~66.9 KB` |
| `fl-framework/protobuf` | `protobufjs/light` + 纯闭包反射协议编解码 | `~75.2 KB` |
| `fl-framework/hot-update` | 差分清单规划、断点续传、版本槽回滚与对应引擎热更后端 | `~22–88 KB` |
| `fl-framework/profiler` | 游戏内性能监控悬浮窗与多模块诊断面板 | `~134.3 KB` |
| `fl-framework/full` | 聚合核心与全部子包的一体化入口 | 全量合并 |

### 目录结构

```text
fl-framework/
├── src/                          # 引擎无关核心源码
│   ├── base/                     # 模块容器 FLFrameworkLaunch、引用池、事件池、链表、异步队列、日志
│   ├── util/                     # 环形 Queue、Stack、LinkedList、UUID、UTF-8 编解码、DisposableGroup
│   ├── event/                    # 事件模块
│   ├── fsm/ & procedure/         # 有限状态机与流程模块
│   ├── task/                     # 任务池与任务管理模块
│   ├── timer/                    # 受控帧定时器模块
│   ├── audio/                    # 5 总线音频管理模块
│   ├── asset/                    # 资源加载、缓存、作用域持有与释放模块
│   ├── object-pool/              # 对象池模块
│   ├── ui/                       # 五层 UI 管理、导航栈、模态冻结与虚拟列表
│   ├── entity/                   # 实体分组与挂载管理模块
│   ├── network/ & http/          # 网络通道、协议拆包、RPC 与 HTTP 客户端
│   ├── datatable/                # 静态配置表模块
│   ├── storage/                  # 分级键值存储与双槽签名后端
│   ├── mvvm/                     # 响应式数据绑定模块
│   ├── red-dot/ & guide/         # 红点树与步骤引导模块
│   ├── localization/             # 多语言模块
│   ├── hot-update/               # 跨端热更新协议与差分下载核心
│   ├── diagnostics/ & profiler/  # 运行时诊断快照与监控面板
│   └── entries/                  # 各 Profile 与子路径构建入口
├── adapter/                      # 宿主引擎适配层
│   ├── cocos/                    # Cocos Creator 3.8+ 适配层
│   ├── godot/                    # Godot 4 (GodotJS) 适配层
│   ├── unity/                    # Unity (PuerTS) 适配层
│   └── minigame/                 # 小游戏宿主适配层
├── examples/                     # 三端启动模板工程
│   ├── cocos/cocos-start-template/
│   ├── godot/godot-start-template/
│   └── unity/puerts-start-template/
├── scripts/                      # 构建、CLI、回归校验与基准测试脚本
├── tests/                        # 回归测试套件
├── docs/                         # 架构说明、接入手册与 TypeDoc API 文档
└── dist/                         # 构建输出目录
```

---

## 平台与构建矩阵

| Profile | 输出目录 | 包含适配层 | 目标环境 |
| :--- | :--- | :--- | :--- |
| `cocos` | `dist/` 及 `dist/profiles/cocos/` | `adapter/cocos` | Cocos Creator 3.8+（Web / Native / 小游戏） |
| `godot` | `dist/profiles/godot/` | `adapter/godot` | Godot 4.2+（GodotJS） |
| `unity` | `dist/profiles/unity/` | `adapter/unity` | Unity 2021.3+（PuerTS） |
| `core` | `dist/profiles/core/` | 无引擎适配层 | Node.js、Web H5 或自定义宿主桥接 |
| `all` | `dist/profiles/all/` | 全部适配层 | 跨端联合测试与全量文档生成 |

---

## 使用约定

- **导入路径**：业务侧统一从 `"fl-framework"` 或 `"fl-framework/<subpath>"` 导入，不直接引用 `src/**` 内部路径。
- **资源释放**：界面或实体在运行期动态加载的资源应绑定至对应的 `FLAssetScope` 或保留租约句柄，在宿主关闭时统一释放。
- **事件与定时器清理**：订阅事件与注册定时器时建议传入 `owner`（如控制器实例 `this`），在销毁阶段调用 `unsubscribeByOwner(this)` 与 `cancelByOwner(this)`；游戏逻辑定时应走 `TimerModule` 而非原生 `setTimeout`。
- **高频对象复用**：高频事件参数与协议消息对象优先通过 `ReferencePool.acquire` 获取并在 `clear()` 中重置字段。

---

## 构建与测试命令

```bash
npm run build-script:release    # 构建全部 5 套 Profile 产物与类型声明
npm run typecheck               # 框架源码严格类型检查
npm run typecheck:test          # 测试代码类型检查
npm run check:jsdoc             # 公开接口 JSDoc 检查
npm run check:adapter           # 适配器公开导出边界检查
npm run check:no-eval           # 构建产物无 eval / Function 扫描
npm run check:release-profiles  # Profile 导出契约与隔离性校验
npm run test:regression         # 运行回归测试套件
npm run bench -- --check        # 运行 V8 微基准测试门禁
npm run sync:templates          # 同步构建产物至三个示例工程
npm run check:cocos-template    # Cocos 启动模板集成检查
npm run check:godot-commercial  # Godot 启动模板编译与集成检查
npm run check:unity-template    # Unity 启动模板编译与集成检查
npm run docs:api                # 生成 TypeDoc API 文档至 docs/api
```

---

## 文档与资源

- [文档目录 (`docs/README.md`)](docs/README.md)
- [项目接入与使用指南 (`docs/project-usage-guide.zh-CN.md`)](docs/project-usage-guide.zh-CN.md)
- [架构与模块 API 参考 (`docs/FL-Framework-Documentation.md`)](docs/FL-Framework-Documentation.md)
- [多 Profile 构建说明 (`docs/build-profiles.zh-CN.md`)](docs/build-profiles.zh-CN.md)
- [热更新接入指南 (`docs/hot-update-integration-guide.zh-CN.md`)](docs/hot-update-integration-guide.zh-CN.md)
- [移动端性能面板与诊断说明 (`docs/runtime-profiler-mobile-console.zh-CN.md`)](docs/runtime-profiler-mobile-console.zh-CN.md)
- [在线 API 参考文档](https://kakuulfox.github.io/fl-framework/api/)（本地路径：`docs/api/index.html`）
- [更新日志 (`CHANGELOG.md`)](CHANGELOG.md)
- 仓库地址：https://cnb.cool/godmud-2026/fl-framework · https://github.com/kakuulfox/fl-framework

---

## 开源协议

详见 [LICENSE](LICENSE)（MIT）。
