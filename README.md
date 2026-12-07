<div align="center">

# FL-Framework

**一套纯 TypeScript 业务内核 · 跨 Cocos · Godot · Unity · 小游戏四端商业交付**

[![Version](https://img.shields.io/badge/version-v1.5.0-2563eb.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8%20Strict-3178c6.svg?logo=typescript&logoColor=white)](tsconfig.json)
[![Zero Eval](https://img.shields.io/badge/MiniGame%20Audit-0%20eval%20%2F%200%20Function-059669.svg)](#5-网络通信与零-eval-protobuf-rpc)
[![Tests](https://img.shields.io/badge/regression-200%2B%20passed-10b981.svg)](#工具链与自动化门禁)

[![Cocos Creator](https://img.shields.io/badge/Cocos%20Creator-3.8%2B-55c2e6.svg)](adapter/cocos/README.md)
[![Godot 4](https://img.shields.io/badge/Godot%204-GodotJS-478cbf.svg?logo=godotengine&logoColor=white)](adapter/godot/README.md)
[![Unity](https://img.shields.io/badge/Unity-PuerTS-000000.svg?logo=unity&logoColor=white)](adapter/unity/README.md)
[![MiniGame](https://img.shields.io/badge/小游戏-微信%20%7C%20抖音%20%7C%20支付宝%20%7C%20快游戏-07c160.svg?logo=wechat&logoColor=white)](#多引擎与小游戏宿主接入)
[![CNB](https://img.shields.io/badge/CNB-主仓库-f97316.svg)](https://cnb.cool/godmud-2026/fl-framework)
[![GitHub](https://img.shields.io/badge/GitHub-镜像仓库-181717.svg?logo=github&logoColor=white)](https://github.com/kakuulfox/fl-framework)

<br />

[快速开始](#-快速开始) · [核心架构](#️-核心架构) · [多引擎接入](#-多引擎与小游戏宿主接入) · [模块实战手册](#-核心模块实战指南) · [CLI 工具链](#️-cli-工程工具链) · [最佳实践](#-商业项目最佳实践) · [文档中心](docs/README.md)

<br />

**简体中文** | [English](README.en.md)

</div>

---

## 📖 项目简介

做中大型商业游戏客户端时，真正拖慢团队进度、引发线上事故的往往不是“写一个技能或画一个界面”，而是底层基础设施的反复踩坑：

- 项目立项换引擎（Cocos 转 Godot 或 Unity PuerTS），难道整套 UI 栈、网络层、配表、红点、引导、存档全部推倒重写？
- 上微信 / 抖音小游戏提审时，因为 `protobufjs` 或响应式库内部使用了 `eval` / `new Function` 被平台直接拒审？
- 界面弹窗连点穿透、异步加载竞态乱序、背包上千格子滚动掉帧、关闭界面后动态图集与 Prefab 内存泄漏？
- 玩家切后台闪退导致本地存档损坏清零，或者直接打开 `LocalStorage` 手改金币数值？

**`fl-framework` 就是为彻底解决这些工程痛点而生的引擎无关商业级 TypeScript 游戏框架。**

它将游戏运行期所需的 **18 个核心业务模块**沉淀在严格类型检查（`strictNullChecks: true`）、`O(1)` 热路径与近零 GC 的纯 TypeScript 内核中，并通过 **5 套隔离构建 Profile + 6 个按需子包** 无缝投递到 **Cocos Creator 3.8+**、**Godot 4 (GodotJS)**、**Unity (PuerTS)** 以及 **微信 / 抖音 / 支付宝 / 快游戏**宿主。

### 为什么选择 FL-Framework？

| 你原本需要自己硬啃的工程坑 | FL-Framework 开箱即用的解决方案 |
| :--- | :--- |
| **多端换引擎重写全套底层** | 纯 TS 零引擎依赖内核 + Cocos / Godot / Unity / 小游戏薄适配层，业务玩法与流程代码跨引擎直接复用 |
| **小游戏动态代码禁令拒审** | 全栈产物通过 `check:no-eval` 扫描门禁：`fl-framework/protobuf` 采用纯闭包反射编解码，**`0 eval` / `0 Function`**，直接过审 |
| **UI 弹窗乱序、穿透与长列表卡顿** | 内置五层语义栈（`Page`/`HUD`/`Popup`/`Overlay`/`Toast`）、页面导航栈、模态遮罩/截图冻结协调器，以及支持多列与不定高的 `VirtualListController`（吞吐提升 **17.3x**） |
| **资源忘记释放导致内存暴涨** | `O(1)` 引用计数句柄 + `FLAssetScope` 作用域自动随界面/实体销毁回收 + 低内存告警分级清理 + 泄漏图谱快照 |
| **闪退坏档与本地明文改档作弊** | `ResilientStorageBackend` 提供 **A/B 双槽原子轮换自愈**（主槽写坏自动回退备槽）+ 键名绑定 **`HMAC-SHA256` 防篡改签名** |
| **策划改表引爆线上空指针** | `fl-framework/datatable` 支持离线 `CSV/TSV` 编译强类型 Schema、`O(1)` 主键/唯一/分组二级索引（**20M+ ops/s**）、启动期跨表外键校验与影子表事务级热补丁 |
| **三端热更新各自重复造轮子** | `fl-framework/hot-update` 统一差分清单规划、MD5 断点续传与启动崩溃自动回滚，原生覆盖 Cocos、Godot（`.pck` 挂载）与 Unity（PuerTS + HybridCLR 钩子） |
| **高频战斗/弹幕引发 GC 卡顿** | 环形缓冲 `Queue`、LIFO `ReferencePool`（`0 B/op`，提速 **4.96x**）、按名空闲栈 `ObjectPool`（提速 **48.1x**）、宿主反向索引 `EventPool`（`0 B/op`） |

---

## 📋 目录

- [项目简介](#-项目简介)
- [核心特性](#-核心特性)
- [快速开始](#-快速开始)
  - [安装与工程初始化](#1-安装与工程初始化)
  - [30 秒第一个完整示例](#2-30-秒第一个完整示例)
- [核心架构](#️-核心架构)
  - [四层解耦模型](#四层解耦模型)
  - [主入口与按需子路径矩阵](#主入口与按需子路径矩阵)
  - [5 套隔离构建 Profile](#5-套隔离构建-profile)
- [多引擎与小游戏宿主接入](#-多引擎与小游戏宿主接入)
  - [Cocos Creator 3.8+](#1-cocos-creator-38-接入)
  - [Godot 4 + GodotJS](#2-godot-4--godotjs-接入)
  - [Unity + PuerTS](#3-unity--puerts-接入)
  - [微信 / 抖音 / 支付宝 / 快游戏](#4-小游戏宿主一键适配)
- [核心模块实战指南](#-核心模块实战指南)
  - [1. 模块容器与流程状态机 (Launch & Procedure)](#1-模块容器与流程状态机-launch--procedure)
  - [2. 五层商业 UI 系统与虚拟列表 (UIModule)](#2-五层商业-ui-系统与虚拟列表-uimodule)
  - [3. 引用计数资源与作用域防泄漏 (FLAssetModule)](#3-引用计数资源与作用域防泄漏-flassetmodule)
  - [4. 零 GC 事件总线 (EventModule)](#4-零-gc-事件总线-eventmodule)
  - [5. 网络通信与零 eval Protobuf RPC (Network & HTTP)](#5-网络通信与零-eval-protobuf-rpc)
  - [6. 强类型配置表与事务热补丁 (DataTableModule)](#6-强类型配置表与事务热补丁-datatablemodule)
  - [7. 双槽自愈与防篡改存档 (StorageModule)](#7-双槽自愈与防篡改存档-storagemodule)
  - [8. 跨引擎 5 总线音频系统 (AudioModule)](#8-跨引擎-5-总线音频系统-audiomodule)
  - [9. 受控帧定时器系统 (TimerModule)](#9-受控帧定时器系统-timermodule)
  - [10. 响应式 MVVM、红点树、新手引导与多语言](#10-响应式-mvvm红点树新手引导与多语言)
  - [11. 跨端差分热更新 (FLHotUpdateService)](#11-跨端差分热更新-flhotupdateservice)
- [CLI 工程工具链](#️-cli-工程工具链)
- [仓库目录结构](#-仓库目录结构)
- [商业项目最佳实践](#-商业项目最佳实践)
- [完整游戏启动流程闭环示例](#-完整游戏启动流程闭环示例)
- [工具链与自动化门禁](#工具链与自动化门禁)
- [文档中心与资源导航](#-文档中心与资源导航)

---

## ✨ 核心特性

- 🎯 **彻底的引擎无关设计** — 业务逻辑仅依赖 `fl-framework` 公开契约，绝不耦合 `cc.Component`、`UnityEngine.MonoBehaviour` 或 `godot.Node`。
- 📦 **主包精简 + 子包按需加载** — 核心主包内聚 18 个高频模块；`mvvm`、`protobuf`、`datatable`、`hot-update`、`minigame`、`profiler` 拆分为独立子路径，不引入零体积负担。
- 🌳 **函数级极致 Tree-Shaking** — `package.json` 原生配置 `"bundler"` 条件导出与 `/*#__PURE__*/` 纯函数标注，下游使用 Vite / Rollup 仅导入 `{ UIKind }` 时产物可摇树至 **37 Bytes**。
- 🛡️ **纯净类型隔离（零全局污染）** — 5 套 Profile 独立生成 `.d.ts`，在 `--lib ES2022 --types [] --strict` 裸环境下严格验证，绝不向业务工程泄漏异构引擎或 Node/DOM 全局类型。
- ⚡ **`O(1)` 热路径与池化底座** — 从事件派发、对象池复用、资源作用域归还到协议粘包拆包，核心链路全面消除稳态帧内堆内存分配。
- 🔍 **全模块可观测与真机调试面板** — 每个核心模块均内置 `dumpDiagnosticsSnapshot()`，配合 `fl-framework/profiler` 可在手机真机直接呼出 FPS、内存、资源引用图与网络监控悬浮窗。

---

## 🚀 快速开始

### 环境要求

| 环境 / 宿主 | 推荐版本 | 说明 |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0`（推荐 `20 LTS`） | 用于构建产物、运行 CLI 脚手架与导表/热更工具 |
| **TypeScript** | `>= 5.0`（仓库内置 `5.8`） | 推荐开启 `"strict": true` |
| **支持引擎** | Cocos Creator `3.8+` / Godot `4.2+` (GodotJS) / Unity `2021.3+` (PuerTS) | 也可在纯 Node / H5 环境直接使用 `core` Profile |

### 1. 安装与工程初始化

根据你的项目阶段，任选以下一种方式即可接入：

#### 方式 A：使用脚手架一键生成三端商业启动工程（新项目推荐）

```bash
# 1. 克隆并构建框架全量发布产物
git clone https://cnb.cool/godmud-2026/fl-framework.git
cd fl-framework
npm ci && npm run build-script:release

# 2. 一键生成 Cocos / Godot / Unity 商业启动工程（自带五层 UI、流程机、热更与调试面板）
npx fl-framework create --engine cocos --name my-rpg-game --target ../my-rpg-game
# 可选 --engine godot 或 --engine unity
```

#### 方式 B：将框架产物一键同步到你现有的游戏工程（已有项目推荐）

```bash
# 自动识别目标目录是 Cocos、Godot 还是 Unity 工程，并投递对应 Profile 的 .mjs/.min.mjs 与纯净 .d.ts
npx fl-framework sync --target /path/to/your-game-project
```

#### 方式 C：通过 NPM 安装依赖

```bash
npm install git+https://cnb.cool/godmud-2026/fl-framework.git
# 或使用 GitHub 镜像源：
# npm install git+https://github.com/kakuulfox/fl-framework.git
```

### 2. 30 秒第一个完整示例

业务层代码在任意引擎中写法完全一致：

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
import { DataTableModule } from "fl-framework/datatable";

// 1. 定义一个可池化复用的强类型游戏事件
const EVENT_PLAYER_LEVEL_UP = Symbol("EVENT_PLAYER_LEVEL_UP");

class PlayerLevelUpEventArgs extends GameEventArgs {
    public level = 1;
    public get id(): symbol {
        return EVENT_PLAYER_LEVEL_UP;
    }
    public override clear(): void {
        this.level = 1;
    }
}

// 2. 在业务系统中获取任意模块（O(1) 缓存直达）
const eventModule = FLFrameworkLaunch.getModule(event.EventModule);
const timerModule = FLFrameworkLaunch.getModule(TimerModule);
const storageModule = FLFrameworkLaunch.getModule(StorageModule);
const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
const tableModule = FLFrameworkLaunch.getModule(DataTableModule);

// 3. 订阅事件（绑定 owner，界面销毁时可一行 unsubscribeByOwner 全部解绑）
const owner = {};
eventModule.subscribe(EVENT_PLAYER_LEVEL_UP, (_sender, e: PlayerLevelUpEventArgs) => {
    console.log(`角色升级至 Lv.${e.level}`);
    storageModule.setJson("player_profile", { level: e.level });
}, owner);

// 4. 从引用池零分配获取事件对象并立即派发
const args = ReferencePool.acquire(PlayerLevelUpEventArgs);
args.level = 10;
eventModule.fireNow(this, args); // 触发完毕后自动归还 ReferencePool

// 5. 打开页面栈 UI & 延迟 1.5 秒执行逻辑
await uiModule.pushPageAsync(1001 /* 主界面 UIID */);
await timerModule.waitSeconds(1.5);

// 6. 宿主销毁时一键清理该宿主名下的全部事件与定时器
eventModule.unsubscribeByOwner(owner);
timerModule.cancelByOwner(owner);
```

---

## 🏗️ 核心架构

### 四层解耦模型

```mermaid
flowchart TD
    subgraph App["业务玩法层 (Gameplay & UI Controllers)"]
        A1["流程状态 (Procedures)"]
        A2["界面与虚拟机模型 (UI & MVVM)"]
        A3["战斗/养成/社交业务模块"]
    end

    subgraph Subpaths["按需扩展子包层 (Zero-Bloat Subpaths)"]
        S1["fl-framework/datatable (强类型配表)"]
        S2["fl-framework/protobuf (零 eval 协议)"]
        S3["fl-framework/mvvm (响应式绑定)"]
        S4["fl-framework/hot-update (差分热更新)"]
        S5["fl-framework/minigame (小游戏适配)"]
        S6["fl-framework/profiler (真机性能面板)"]
    end

    subgraph Core["纯 TypeScript 引擎无关内核 (fl-framework Core)"]
        C1["FLFrameworkLaunch · ReferencePool · ObjectPool · EventModule"]
        C2["FsmModule · ProcedureModule · TaskModule · TimerModule"]
        C3["UIModule (五层栈/虚拟列表) · EntityModule · FLAssetModule (Scope)"]
        C4["NetworkModule (WS/Stream RPC) · HttpModule · AudioModule · StorageModule"]
        C5["RedDotModule · GuideModule · LocalizationModule · Diagnostics"]
    end

    subgraph Adapters["多引擎与平台薄适配层 (Isolated Build Profiles)"]
        P1["Cocos Creator 3.8+\n(CocosFrameworkDriver)"]
        P2["Godot 4 + GodotJS\n(GodotFrameworkDriver)"]
        P3["Unity + PuerTS\n(UnityFrameworkDriver)"]
        P4["MiniGame Hosts\n(wx / tt / my / qg)"]
    end

    App --> Subpaths
    App --> Core
    Subpaths --> Core
    Core --> Adapters
```

### 主入口与按需子路径矩阵

#### 1. 核心主入口模块（`import { ... } from "fl-framework"`）

| 模块 / 导出名 | 默认优先级 | 核心职责与亮点 |
| :--- | :---: | :--- |
| `FLFrameworkLaunch` | — | 全局模块容器，按 `priority` 驱动帧更新 `update(dt, realDt)` 与逆序安全销毁 `shutdown()` |
| `event` (`EventModule`) | `100` | 零分配事件池，支持幂等 `dispose` 返回值、`unsubscribeByOwner(owner)` 批量解绑与重入安全派发 |
| `objectPool` (`FLObjectPoolModule`) | `90` | `O(1)` 按名空闲栈实例复用池，支持容量上限、过期自动清理、锁定与优先级淘汰 |
| `FsmModule` / `ProcedureModule` | `60` / `-10` | 有限状态机与全局游戏流程编排（如启动 -> 热更 -> 预加载配表 -> 登录 -> 大厅） |
| `TimerModule` (`timer`) | `50` | 受控帧时钟定时器：支持 `once`、`loop`、`repeat`、`countdown`、`waitSeconds`、分组 `timeScale` 与非缩放时间 |
| `AudioModule` (`audio`) | `0` | 5 总线混音（`Master`/`BGM`/`SFX`/`Voice`/`UI`）、BGM 压栈交叉淡入淡出、语音自动闪避（Ducking）、SFX 冷却限流 |
| `FLAssetModule` (`asset`) | `0` | `O(1)` 引用计数资源与 Bundle 生命周期、`FLAssetScope` 作用域持有、低内存分级回收与泄漏诊断 |
| `UIModule` (`ui`) | `0` | 5 层语义栈、路由页面栈（`pushPage`/`popPage`）、模态遮罩与截图冻结（`FreezeRoot`）、`VirtualListController` |
| `EntityModule` (`Entity` / `entity`) | `0` | 实体分组池化加载、父子层级挂接（Attach/Detach）与实体级资源作用域管理 |
| `NetworkModule` (`net`) | `0` | 同时支持 `WebSocket` 与 `Stream` 字节流通道（`LengthPrefixedPacketFramer`），统一 `Notify/Request/Response/Push` 与 `sequence` 超时 RPC、心跳及自动重连 |
| `HttpModule` (`http`) | `0` | 可插拔传输层 HTTP 客户端，支持并发去重、指数退避重试、主动取消与容量有界 FIFO 响应缓存 |
| `StorageModule` (`storage`) | `0` | 支持 `global` / `account` / `role` 三级隔离命名空间、版本迁移与 `ResilientStorageBackend` 防坏档防篡改后端 |
| `RedDotModule` (`redDot`) | `0` | 按深度分桶单波次脏值冒泡的层级红点树，告别递归重复计算 |
| `GuideModule` (`guide`) | `0` | 条件门控的新手/功能引导步骤状态机，内置完成态持久化与恢复 |
| `LocalizationModule` (`localization`) | `0` | 多语言回退链、位置/具名占位符格式化与异步词表加载器 |
| `TaskModule` (`task` / `taskInfra`) | `0` | 异步任务代理池与支持重试、取消、进度回调的 `FLAsyncTaskQueue` |
| `RuntimeDiagnosticsModule` | `0` | 聚合全模块运行态快照与零开销 `hasRuntimeProfilerTraceSinks()` 追踪热路径 |

#### 2. 按需扩展子包（不引入不占任何首包体积）

| 子路径包名 | 压缩体积 (`.min.mjs`) | 适用场景与核心能力 |
| :--- | :---: | :--- |
| `fl-framework/minigame` | **~7.8 KB** | 微信(`wx`) / 抖音(`tt`) / 支付宝(`my`) / 快游戏(`qg`) 一键适配：HTTP `RequestTask`、多实例并发 `SocketTask`、`StorageSync` 及前后台/内存告警生命周期绑定 |
| `fl-framework/datatable` | **~9.0 KB** | 强类型只读配置表：`O(1)` 主键/复合键/唯一索引/分组索引、并发去重懒加载、启动期跨表外键校验、事务性热补丁 `applyHotPatch` |
| `fl-framework/mvvm` | **~66.9 KB** | 响应式数据绑定：`observable`、`computed`、`MVVMDataBase`、`MVVMViewBinder`（纯代理/存取器实现，零 `new Function`） |
| `fl-framework/protobuf` | **~75.2 KB** | 基于 `protobufjs/light` 定制的纯闭包反射编解码器，彻底剔除动态代码生成，100% 通过各渠道小游戏机审 |
| `fl-framework/hot-update` | **~22–88 KB** | 跨引擎差分清单比对、MD5 校验断点续传、启动失败自动回滚，按 Profile 自动包含 Cocos / Godot / Unity 专属后端 |
| `fl-framework/profiler` | **~134.3 KB** | 游戏内真机性能监控悬浮 HUD 与多页签诊断面板（帧率、DrawCall、内存、资源持有树、UI 栈、网络队列） |
| `fl-framework/full` | 全量聚合 | 兼容一体包入口（一次性导出核心与全部子包） |

### 5 套隔离构建 Profile

执行 `npm run build-script:release` 会按顺序独立构建 5 套完全隔离的产物并输出 SHA-256 校验清单 `dist/profiles/manifest.json`：

| Profile 名称 | 产物目录 | 包含内容 | 适用宿主工程 |
| :--- | :--- | :--- | :--- |
| **`cocos`**（默认根 `dist/`） | `dist/` 与 `dist/profiles/cocos/` | 核心层 + `adapter/cocos` | Cocos Creator 3.8+（Web / iOS / Android / 微信·抖音小游戏） |
| **`godot`** | `dist/profiles/godot/` | 核心层 + `adapter/godot` | Godot 4.2+（GodotJS / QuickJS / V8） |
| **`unity`** | `dist/profiles/unity/` | 核心层 + `adapter/unity` | Unity 2021.3+（PuerTS + Resources / Addressables / HybridCLR） |
| **`core`** | `dist/profiles/core/` | 纯引擎无关核心层 | Node.js 机器人压测客户端、H5 独立页游、自研引擎桥接 |
| **`all`** | `dist/profiles/all/` | 核心层 + 全部适配器 | 跨端联合仿真测试与全量 API 文档生成 |

---

## 🔌 多引擎与小游戏宿主接入

各引擎接入遵循统一的 **Driver 三步曲**：`bootstrap(options)` -> `update(dt, realDt)` -> `shutdown()`。框架已为三大引擎内置开箱即用的宿主 Driver。

### 1. Cocos Creator 3.8+ 接入

将组件继承自 `CocosFrameworkDriver`（已内置自动 `update` 与 `onDestroy` 清理），在 `start()` 中完成五层 UI 根节点装配：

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
            profilerModule: installRuntimeProfiler // 开发期一键挂载真机监控悬浮窗
        });

        // 启动首个游戏流程
        ctx.getModule(ProcedureModule).startProcedure(BootProcedure);
    }
}
```

> 完整可运行工程见：[examples/cocos/cocos-start-template](examples/cocos/cocos-start-template/README.md) · 详细说明见 [adapter/cocos/README.md](adapter/cocos/README.md)

### 2. Godot 4 + GodotJS 接入

使用 `GodotFrameworkDriver` 桥接 Godot 场景树节点（采用结构化宿主接口，零 `declare module "godot"` 全局污染）：

```ts
import { GodotFrameworkDriver, closeTopmostResponsiveGodotUI } from "fl-framework";

export class MainEntry {
    private readonly _driver = new GodotFrameworkDriver();

    public ready(roots: {
        pageRoot: unknown;
        hudRoot: unknown;
        popupRoot: unknown;
        overlayRoot: unknown;
        toastRoot: unknown;
        entityRoot: unknown;
    }): void {
        this._driver.bootstrap({
            uiRoot: roots.pageRoot as any,
            hudRoot: roots.hudRoot as any,
            popupRoot: roots.popupRoot as any,
            overlayRoot: roots.overlayRoot as any,
            toastRoot: roots.toastRoot as any,
            entityRoot: roots.entityRoot as any,
            uiConfigs: MY_UI_CONFIGS
        });
    }

    public process(delta: number): void {
        this._driver.update(delta, delta);
    }

    public onEscapePressed(): boolean {
        // 一键响应返回键/ESC 关闭当前最顶层可关闭弹窗或回退页面栈
        return closeTopmostResponsiveGodotUI("escape");
    }

    public exitTree(): void {
        this._driver.shutdown();
    }
}
```

> 完整可运行工程见：[examples/godot/godot-start-template](examples/godot/godot-start-template/README.zh-CN.md) · 详细说明见 [adapter/godot/README.md](adapter/godot/README.md)

### 3. Unity + PuerTS 接入

在 PuerTS TypeScript 入口中通过 `UnityFrameworkDriver` 桥接 Unity `GameObject` 层级与 `Resources` / `Addressables` 加载器：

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
        resourceBridge: hostRoots.addressablesOrResourcesBridge,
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

> 完整可运行工程见：[examples/unity/puerts-start-template](examples/unity/puerts-start-template/README.md) · 详细说明见 [adapter/unity/README.md](adapter/unity/README.md)

### 4. 小游戏宿主一键适配

针对微信（`wx`）、抖音（`tt`）、支付宝（`my`）、快游戏（`qg`），只需在启动时调用一行 `installMiniGameAdapters()`，在非小游戏 H5/Native 环境下会自动安全空转（`installed: false`）：

```ts
import { installMiniGameAdapters } from "fl-framework/minigame";

const miniGame = installMiniGameAdapters({
    bindHttp: true,          // 自动将 HttpModule 切换为 wx.request / tt.request
    bindNetworkSocket: true, // 自动注入支持多通道并发的独立 SocketTask 工厂
    bindStorage: true,       // 自动将 StorageModule 切换为 StorageSync 持久化
    bindLifecycle: true      // 自动绑定 onShow/onHide 音频恢复与 onMemoryWarning 低内存清理
});

console.log("是否运行在小游戏宿主:", miniGame.installed);
```

---

## 📦 核心模块实战指南

### 1. 模块容器与流程状态机 (`Launch & Procedure`)

用 `ProcedureBase` 拆分游戏宏观阶段，彻底告别几千行的巨型 `GameManager`：

```ts
import { FLFrameworkLaunch, FsmModule, ProcedureModule, procedure } from "fl-framework";

class BootProcedure extends procedure.ProcedureBase {
    public override onEnter(procedureOwner: procedure.IFsm<ProcedureModule>): void {
        console.log("[Procedure] 启动环境自检完成，进入配表预加载流程");
        this.changeState(procedureOwner, PreloadProcedure);
    }
}

class PreloadProcedure extends procedure.ProcedureBase {
    private _ready = false;

    public override onEnter(): void {
        this._ready = false;
        void this.preloadAll().then(() => {
            this._ready = true;
        });
    }

    public override onUpdate(procedureOwner: procedure.IFsm<ProcedureModule>): void {
        if (this._ready) {
            this.changeState(procedureOwner, LobbyProcedure);
        }
    }

    private async preloadAll(): Promise<void> {
        // 执行配表、首屏资源加载...
    }
}

class LobbyProcedure extends procedure.ProcedureBase {
    public override onEnter(): void {
        console.log("[Procedure] 已进入主城大厅");
    }
}

// 初始化并启动流程状态机
const fsmModule = FLFrameworkLaunch.getModule(FsmModule);
const procedureModule = FLFrameworkLaunch.getModule(ProcedureModule);
procedureModule.initialize(fsmModule, new BootProcedure(), new PreloadProcedure(), new LobbyProcedure());
procedureModule.startProcedure(BootProcedure);
```

---

### 2. 五层商业 UI 系统与虚拟列表 (`UIModule`)

#### 五层 UI 语义与页面栈导航

| 层级 (`UILayerName`) | 典型业务界面 | 核心特性 |
| :--- | :--- | :--- |
| **`Page`** | 登录页、主城、全屏背包、商城 | 支持 `pushPageAsync` / `replacePageAsync` / `popPage` / `popToRoute` 路由栈回退 |
| **`HUD`** | 顶部货币栏、主城摇杆、小地图 | 常驻叠加层，不打断底层输入 |
| **`Popup`** | 奖励结算框、二次确认框、活动弹窗 | 支持遮罩点击关闭、模态阻断与 `freezeBelow` 下层截图冻结降载 |
| **`Overlay`** | 新手引导镂空层、网络断线重连菊花 | 覆盖在普通弹窗之上的强阻断层 |
| **`Toast`** | 战力飘字、获得道具提示 | 纯展示弱交互层，不拦截点击 |

```ts
import { FLFrameworkLaunch, ui } from "fl-framework";

const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);

// 1. 页面栈前进与返回（自动暂停被覆盖的全屏页）
await uiModule.pushPageAsync(UIID.MainCity);
await uiModule.pushPageAsync(UIID.BagPage, { userData: { defaultTab: "equip" } });
uiModule.popPage(); // 关闭背包并自动恢复主城页

// 2. 打开模态弹窗（支持按需覆盖遮罩与点击空白关闭策略）
const popupSerialId = await uiModule.openUICtrlAsync(UIID.RewardPopup, {
    userData: { items: [{ id: 1001, count: 50 }] },
    maskPolicyOverride: { visible: true, closeOnTap: true }
});

// 3. 绑定物理返回键 / ESC 键：自动寻址最上层允许关闭的弹窗或页面
const closed = uiModule.closeTopmostUserClosableUICtrl("escape");
```

#### 高性能虚拟列表 (`VirtualListController`)

原生支持单列列表、多列网格（Grid）以及基于 `Float64Array` 二分查找的不定高聊天列表：

```ts
import { VirtualListController } from "fl-framework";

const virtualList = new VirtualListController({
    items: bagItemList,
    getKey: (item) => item.uid
});

// 滚动时传入当前视口偏移与尺寸，仅计算可见项排版（稳态缓存零分配）
const frame = virtualList.render({
    scrollOffset: currentScrollY,
    viewportSize: 640,
    itemSize: 120,     // 行高
    columns: 4,        // 4 列背包网格
    rowGap: 12,
    columnGap: 12,
    crossItemSize: 120,
    overscan: 2        // 上下预留缓冲行数，滑动零闪烁
});
// frame.items 包含当前可见条目的索引、主轴偏移与交叉轴坐标
```

---

### 3. 引用计数资源与作用域防泄漏 (`FLAssetModule`)

商业项目最常见的内存泄漏，就是界面打开后异步加载了若干图标/特效，界面关闭时忘记逐个 `release`。使用 **资源作用域（Scope）** 可将所有动态资源绑定到宿主生命周期一次性自动回收：

```ts
import { FLFrameworkLaunch, asset } from "fl-framework";

const assetModule = FLFrameworkLaunch.getModule(asset.FLAssetModule);

// 1. 加载预制体或任意类型资源（返回池化引用计数句柄）
const handle = await assetModule.loadPrefabAsync("ui-bundle", "prefabs/HeroCard");

// 2. 将动态加载的资源挂入当前界面的专属 Scope
assetModule.retainLoadedAsset(handle.asset, "scope:HeroDetailUI");

// 3. 当受到系统内存告警（如小游戏 onMemoryWarning）时执行分级清理
const cleanup = assetModule.runLowMemoryCleanup("warning");

// 4. 随时导出资源与 Bundle 引用图，排查谁还在持有未释放的资源
const snapshot = assetModule.dumpDiagnosticsSnapshot();
console.log("当前常驻资源数:", snapshot.assets.length);
```

---

### 4. 零 GC 事件总线 (`EventModule`)

支持**幂等退订函数**与**按宿主批量退订 (`unsubscribeByOwner`)**，以及下一帧队列派发（`fire`）与当前帧同步派发（`fireNow`）：

```ts
import { FLFrameworkLaunch, event, GameEventArgs, ReferencePool } from "fl-framework";

export const EVT_GOLD_CHANGED = Symbol("EVT_GOLD_CHANGED");

export class GoldChangedEventArgs extends GameEventArgs {
    public currentGold = 0;
    public delta = 0;
    public get id(): symbol {
        return EVT_GOLD_CHANGED;
    }
    public override clear(): void {
        this.currentGold = 0;
        this.delta = 0;
    }
}

const eventModule = FLFrameworkLaunch.getModule(event.EventModule);

class TopCurrencyBar {
    public onOpen(): void {
        // 传入 this 作为 owner，无需手动存一堆回调函数引用
        eventModule.subscribe(EVT_GOLD_CHANGED, this.onGoldChanged, this);
    }

    private readonly onGoldChanged = (_sender: unknown, e: GoldChangedEventArgs): void => {
        console.log(`金币变化: ${e.delta >= 0 ? "+" : ""}${e.delta} -> 当前: ${e.currentGold}`);
    };

    public onClose(): void {
        // O(K) 复杂度一次性解绑当前组件注册的所有事件！
        eventModule.unsubscribeByOwner(this);
    }
}

// 派发端：从引用池获取参数，派发完成后框架自动回收到池中（稳态 0 B/op）
const ev = ReferencePool.acquire(GoldChangedEventArgs);
ev.currentGold = 9999;
ev.delta = 500;
eventModule.fire(null, ev);
```

---

### 5. 网络通信与零 `eval` Protobuf RPC

#### 长连接通道 + `sequence` 异步 RPC (`NetworkModule`)

内置长度前缀拆包器（`LengthPrefixedPacketFramer`）、心跳保活、断线重连策略，以及统一的 `Notify` / `Request` / `Response` / `Push` 消息模型：

```ts
import { FLFrameworkLaunch, net } from "fl-framework";
import { protobuf } from "fl-framework/protobuf";

const netModule = FLFrameworkLaunch.getModule(net.NetworkModule);

// 发起带超时保护的异步 RPC 请求（底层通过 sequence 自动匹配回包）
const resp = await channel.requestAsync({
    msgId: 2001,
    payload: encodedBytes,
    timeoutMs: 5000
});
```

#### HTTP 客户端（去重、重试与有界缓存）

```ts
import { FLFrameworkLaunch, http } from "fl-framework";

const httpModule = FLFrameworkLaunch.getModule(http.HttpModule);

// 默认自动合并相同 URL 的并发 GET 请求，并可开启 60s 内存 FIFO 响应缓存
const serverList = await httpModule.get<{ servers: string[] }>(
    "https://api.example.com/v1/servers",
    "json",
    undefined,
    8000,
    60_000
);
```

---

### 6. 强类型配置表与事务热补丁 (`DataTableModule`)

通过 `fl-framework/datatable` 按需引入，兼顾 **`O(1)` 极速索引查询**、**启动期跨表外键防呆** 与 **不停机热更替换**：

```ts
import { FLFrameworkLaunch } from "fl-framework";
import { DataTableModule, composeDataTableKey, type DataTableSchema } from "fl-framework/datatable";

interface ItemRow {
    readonly id: number;
    readonly code: string;
    readonly quality: number;
    readonly rewardGroupId: number;
}

const ItemTableSchema: DataTableSchema<ItemRow, number> = {
    name: "Item",
    primaryKey: "id",
    uniqueIndexes: {
        byCode: (r) => r.code       // 预建唯一二级索引 (O(1))
    },
    groupIndexes: {
        byQuality: (r) => r.quality // 预建分组二级索引 (O(1))
    },
    foreignKeys: [
        { targetTable: "RewardGroup", selector: (r) => r.rewardGroupId, ignoreZeroOrEmpty: true }
    ]
};

const tables = FLFrameworkLaunch.getModule(DataTableModule);

// 1. 注册懒加载器并批量预加载
tables.registerLoader(ItemTableSchema, () => fetch("/tables/Item.json").then((r) => r.text()));
await tables.preloadTablesAsync();

// 2. 启动期校验跨表外键完整性（策划配错外键立即精准报错定位行号）
tables.validateAllOrThrow();

// 3. O(1) 查询：主键、唯一索引、分组索引（未命中返回共享冻结空数组，零 GC）
const itemTable = tables.getTableOrThrow<ItemRow>("Item");
const sword = itemTable.getOrThrow(1001);
const potion = itemTable.getByUniqueIndex("byCode", "hp_potion_s");
const legendaryItems = itemTable.getByGroupIndex("byQuality", 5);

// 4. 在线收到热更配表补丁：先在影子表完成索引重建与外键校验，全部通过后原子替换现网数据！
tables.applyHotPatch({
    Item: updatedItemJsonString
}, { version: "1.5.1-hotfix1" });
```

---

### 7. 双槽自愈与防篡改存档 (`StorageModule`)

支持按 **全局（`global`）/ 账号（`account`）/ 角色（`role`）** 三级作用域自动隔离键名，避免多账号切换串档；叠加 `ResilientStorageBackend` 即可获得金融级防坏档与防改档保护：

```ts
import {
    FLFrameworkLaunch,
    StorageModule,
    StorageScopeType,
    BrowserLocalStorageBackend,
    ResilientStorageBackend
} from "fl-framework";

const storage = FLFrameworkLaunch.getModule(StorageModule);

// 包装任意底层存储后端：开启 A/B 双槽原子备份 + 键名绑定 HMAC-SHA256 签名
storage.setBackend(new ResilientStorageBackend(new BrowserLocalStorageBackend(), {
    secret: "your-game-hmac-key-v1",
    enableDualSlotBackup: true,
    onIntegrityFailure: (ev) => {
        console.warn(`[Storage] 检测到槽位异常 (${ev.slot}: ${ev.reason}), 已自愈恢复=${ev.recoveredFromBackup}`);
    }
}));

// 设置当前登录账号与角色上下文，后续读写自动隔离在该角色名下
storage.setDefaultScope({
    scope: StorageScopeType.Role,
    accountId: "acc_10086",
    roleId: "role_01"
});

storage.setJson("bag_snapshot", { gold: 5800, diamond: 120 });
const snapshot = storage.getJson<{ gold: number; diamond: number }>("bag_snapshot");
```

---

### 8. 跨引擎 5 总线音频系统 (`AudioModule`)

内置 `Master` / `BGM` / `SFX` / `Voice` / `UI` 五条独立混音通道，原生解决“进 Boss 战临时换 BGM 打完恢复原主城 BGM”、“播放剧情配音时自动平滑压低背景音乐”、“同帧 30 个受击音效爆音”三大难题：

```ts
import { FLFrameworkLaunch, AudioModule, StorageModule } from "fl-framework";

const audioModule = FLFrameworkLaunch.getModule(AudioModule);
const storageModule = FLFrameworkLaunch.getModule(StorageModule);

// 1. 绑定本地存储：玩家调节的各通道音量与静音开关自动持久化恢复
audioModule.bindStorage(storageModule);

// 2. 播放主城 BGM（1.2 秒淡入）
audioModule.playBgm("bgm/main_city", { fadeInSeconds: 1.2 });

// 3. 遭遇突发战斗：压栈播放战斗 BGM，战斗结束一行 popBgm 交叉淡出恢复主城 BGM！
audioModule.pushBgm("bgm/boss_battle", { crossfadeSeconds: 0.8 });
// ... 战斗结束后：
audioModule.popBgm(1.0);

// 4. 播放角色配音（播放期间自动将 BGM 压低至 30%，配音结束自动平滑回升）
audioModule.playVoice("voice/npc_greeting_01", { duckBgmFactor: 0.3 });

// 5. 播放高频战斗音效（自动执行 0.06s 同音效冷却限流与优先级并发淘汰）
audioModule.playSfx("sfx/sword_hit", { cooldownSeconds: 0.06, priority: 10 });
```

---

### 9. 受控帧定时器系统 (`TimerModule`)

完全由框架帧循环驱动（严禁在游戏逻辑中裸用不受暂停控制的 `setTimeout` / `setInterval`），支持按分组调节倍速（如技能慢镜头 `timeScale = 0.2` 而 UI 倒计时不受影响）：

```ts
import { FLFrameworkLaunch, TimerModule } from "fl-framework";

const timer = FLFrameworkLaunch.getModule(TimerModule);

// 1. 战斗分组开启 0.25x 子弹时间慢动作，不影响默认组与 UI 组
timer.setGroupTimeScale("battle", 0.25);

// 2. 活动倒计时（每秒回调剩余秒数与 0~1 进度，不受全局子弹时间影响）
const cdHandle = timer.countdown(
    60,
    1.0,
    (remainingSec, progress) => {
        console.log(`剩余 ${Math.ceil(remainingSec)}s (${(progress * 100).toFixed(0)}%)`);
    },
    () => console.log("倒计时结束！"),
    { useUnscaledTime: true, owner: this }
);

// 3. 在 async 技能连招逻辑中按受控游戏帧时钟等待 0.4 秒
await timer.waitSeconds(0.4, { group: "battle", owner: this, resolveOnCancel: true });
```

---

### 10. 响应式 MVVM、红点树、新手引导与多语言

```ts
import { FLFrameworkLaunch, RedDotModule, GuideModule, localization } from "fl-framework";
import { observable, autorun } from "fl-framework/mvvm";

// A. 响应式 MVVM（零 eval / 零 Function）
const vm = observable({ hp: 100, maxHp: 100 });
const stopWatch = autorun(() => {
    console.log(`血量百分比: ${Math.round((vm.hp / vm.maxHp) * 100)}%`);
});
vm.hp = 75; // 自动触发视图刷新

// B. 层级红点树（叶子变化仅触发单波次按深度向上汇总）
const redDot = FLFrameworkLaunch.getModule(RedDotModule);
redDot.registerLeaf("Main/Bag/Equip", () => unreadEquipCount);
redDot.markDirty("Main/Bag/Equip"); // 自动冒泡重算 Main/Bag 与 Main

// C. 多语言格式化
const i18n = FLFrameworkLaunch.getModule(localization.LocalizationModule);
i18n.setLanguage("zh-CN");
```

---

### 11. 跨端差分热更新 (`FLHotUpdateService`)

无论是 Cocos 原生/小游戏、Godot `.pck` 补丁包还是 Unity PuerTS 脚本 + Addressables，上层业务统一通过 `FLHotUpdateService` 编排检查、下载、MD5 校验与启动回滚：

```ts
import { applyGodotHotUpdateBoot, createGodotHotUpdateService } from "fl-framework/hot-update";

// 1. 主场景启动前执行健康计数、连续崩溃自动回滚与 .pck / 脚本覆盖挂载（Cocos/Unity 同理）
applyGodotHotUpdateBoot({ appId: "my-game", channel: "prod", maxPendingHealthBoots: 2 });

// 2. 创建热更新服务，监听字节级下载进度并执行差分更新
const updater = createGodotHotUpdateService({
    appId: "my-game",
    channel: "prod",
    remoteManifestUrl: "https://cdn.example.com/patch/project.manifest",
    embeddedVersion: "1.5.0"
});

updater.onProgress((p) => {
    console.log(`热更进度: ${(p.percentByBytes * 100).toFixed(1)}%`);
});

const check = await updater.checkForUpdate();
if (check.hasUpdate) {
    await updater.downloadAndActivate();
}

// 3. 首屏核心流程稳定进入大厅后，标记当前热更版本健康
await updater.markActiveVersionHealthy();
```

---

## 🛠️ CLI 工程工具链

框架内置统一命令行工具 `fl-framework`（也可通过 `npm run <script>` 直接调用），打通从建项、同步、导表到发版热更的全链路：

```bash
# 1. 查看当前构建版本、各 Profile 压缩体积与子包信息
npx fl-framework info

# 2. 创建商业级多引擎启动工程（自动剔除引擎缓存目录并初始化项目名/UUID）
npx fl-framework create --engine <cocos|godot|unity> --name <game-name> --target <new-dir>

# 3. 自动探测下游工程引擎类型，同步匹配的 Profile 构建产物与 .d.ts 声明
npx fl-framework sync --target <project-dir> [--profile auto|cocos|godot|unity|core] [--check]

# 4. 离线编译 CSV / TSV / JSON 配置表并自动生成强类型 TypeScript Schema
npx fl-framework gen-table --src ./design/csv --out-json ./assets/tables --out-ts ./src/gen/tables.ts

# 5. 扫描热更构建目录生成跨端差分清单（version.manifest + project.manifest）
npx fl-framework manifest --src ./build/remote --out ./build/manifests --version 1.5.1 --url https://cdn.example.com/v1.5.1/
```

---

## 📁 仓库目录结构

```text
fl-framework/
├── src/                          # 纯 TypeScript 引擎无关运行时核心（strictNullChecks: true）
│   ├── base/                     # 模块容器 FLFrameworkLaunch、引用池、事件池、链表、异步队列与日志
│   ├── event/                    # 零分配事件总线模块（支持 owner 批量解绑）
│   ├── fsm/ & procedure/         # 有限状态机与全局游戏流程系统
│   ├── ui/                       # 五层商业 UI 栈、路由栈、模态/截图冻结协调器与虚拟列表
│   ├── entity/                   # 实体分组池化加载与父子挂接系统
│   ├── asset/                    # 引用计数资源管理、FLAssetScope 作用域、预算与泄漏诊断
│   ├── object-pool/              # O(1) 按名空闲栈对象池系统
│   ├── network/ & http/          # WebSocket/Stream 拆包与 sequence RPC、可插拔 HTTP 客户端
│   ├── datatable/                # O(1) 多维索引强类型配置表、外键校验与事务热替换
│   ├── storage/                  # 三级作用域 KV/JSON 存储与 ResilientStorageBackend 双槽防篡改后端
│   ├── audio/                    # 5 总线混音、BGM 压栈淡入淡出、语音闪避与 SFX 并发治理
│   ├── timer/                    # 分组倍速受控帧定时器、倒计时与异步帧等待
│   ├── mvvm/                     # 响应式数据绑定（零 new Function）
│   ├── red-dot/ & guide/         # 深度分桶红点树与步骤化新手引导状态机
│   ├── localization/             # 多语言字典与占位符格式化
│   ├── hot-update/               # 跨端差分清单比对、断点续传与启动自动回滚核心
│   ├── diagnostics/ & profiler/  # 运行态诊断快照与真机性能监控悬浮面板
│   └── entries/                  # 5 套 Profile 与 7 个按需子路径打包入口定义
├── adapter/                      # 各宿主引擎与平台薄适配层（严控公开导出边界）
│   ├── cocos/                    # Cocos Creator 3.8+ 驱动、五层 UI、资源作用域与原生/JS 热更后端
│   ├── godot/                    # Godot 4 (GodotJS) 驱动、多线程资源轮询与 .pck 热更后端
│   ├── unity/                    # Unity (PuerTS) 驱动、Resources/Addressables 桥接与热更后端
│   └── minigame/                 # 微信 / 抖音 / 支付宝 / 快游戏跨宿主薄适配层
├── examples/                     # 纳入 CI 门禁校验的三大引擎商业启动模板
│   ├── cocos/cocos-start-template/
│   ├── godot/godot-start-template/
│   └── unity/puerts-start-template/
├── scripts/                      # 构建管线、CLI 脚手架、导表/热更工具、回归门禁与 V8 基准测试
├── tests/                        # 200+ 项核心运行时、边界异常与性能回归测试套件
├── docs/                         # 架构手册、多端接入指南、排障手册与 TypeDoc API 文档
└── dist/                         # 构建输出目录（含单文件 .mjs/.min.mjs、模块化 esm/ 与 profiles/）
```

---

## 💡 商业项目最佳实践

### 1. 导入边界与体积控制
- ✅ **推荐做法**：业务代码统一从包名导入（`import { ... } from "fl-framework"`），重型能力按需从子路径导入（如 `fl-framework/datatable`、`fl-framework/protobuf`）。
- ❌ **避免做法**：严禁跨边界深层导入内部源码路径（如 `fl-framework/src/ui/ui-module`），否则会破坏 Profile 隔离与升级兼容性。

### 2. 资源生命周期与防泄漏
- ✅ **推荐做法**：UI 或实体运行期动态加载的图标、立绘、特效，统一绑定到该界面/实体的 `FLAssetScope`，在界面关闭时随作用域一次性释放。
- ❌ **避免做法**：不要只把 `handle.asset` 缓存在全局变量而丢弃句柄或作用域，也不要绕过 `FLAssetModule` 直接调用底层引擎的暴力 `destroy` 导致引用计数失真。

### 3. 事件与定时器解绑
- ✅ **推荐做法**：在 UI 控制器或实体中调用 `eventModule.subscribe(..., this)` 与 `timerModule.once(..., { owner: this })`，并在 `onClose` / `onDestroy` 中统一执行 `unsubscribeByOwner(this)` 和 `cancelByOwner(this)`。
- ❌ **避免做法**：严禁在游戏玩法逻辑中使用原生 `window.setTimeout` / `setInterval`（游戏切后台、倍速或暂停时原生定时器会继续乱跑并访问已销毁节点引发崩溃）。

### 4. 高频对象零 GC 纪律
- ✅ **推荐做法**：高频派发的 `GameEventArgs`、网络包上下文与战斗指令统一通过 `ReferencePool.acquire(Type)` 获取，并在 `clear()` 中彻底重置引用字段；列表筛选优先复用 `outResults` 数组参数。
- ❌ **避免做法**：不要在 `update()` 每帧循环中频繁 `new` 临时对象、拼接闭包或无节制触发 `Array.prototype.filter/map`。

### 5. 小游戏过审合规
- ✅ **推荐做法**：小游戏渠道一律使用 `fl-framework/protobuf` 与 `fl-framework/mvvm`，发包前执行 `npm run check:no-eval` 确保制品中不含任何 `eval` 或 `Function` 构造器。
- ❌ **避免做法**：不要自行引入原版未裁剪的第三方动态代码生成库。

---

## 📖 完整游戏启动流程闭环示例

下面展示一个标准商业项目在引擎启动后，如何通过 `ProcedureModule` 串联 **小游戏适配 -> 防篡改存档挂载 -> 热更新自检 -> 配表预加载与外键校验 -> 进入登录/主城界面** 的完整闭环：

```ts
import {
    FLFrameworkLaunch,
    FsmModule,
    ProcedureModule,
    StorageModule,
    ResilientStorageBackend,
    AudioModule,
    ui,
    procedure
} from "fl-framework";
import { installMiniGameAdapters } from "fl-framework/minigame";
import { DataTableModule } from "fl-framework/datatable";

// 阶段 1：平台环境与基础服务装配
class EnvInitProcedure extends procedure.ProcedureBase {
    public override onEnter(owner: procedure.IFsm<ProcedureModule>): void {
        // 自动探测并挂载微信/抖音小游戏适配（H5/Native 下自动跳过）
        installMiniGameAdapters();

        // 将当前存储后端升级为 A/B 双槽断电自愈 + HMAC 防篡改后端
        const storage = FLFrameworkLaunch.getModule(StorageModule);
        storage.setBackend(new ResilientStorageBackend(storage.backend, {
            secret: "prod-save-hmac-v1"
        }));

        // 绑定音频通道音量自动持久化
        FLFrameworkLaunch.getModule(AudioModule).bindStorage(storage);

        this.changeState(owner, TablePreloadProcedure);
    }
}

// 阶段 2：并发预加载配置表并执行跨表外键完整性校验
class TablePreloadProcedure extends procedure.ProcedureBase {
    private _done = false;

    public override onEnter(): void {
        this._done = false;
        const tables = FLFrameworkLaunch.getModule(DataTableModule);
        void tables.preloadTablesAsync().then(() => {
            tables.validateAllOrThrow();
            this._done = true;
        });
    }

    public override onUpdate(owner: procedure.IFsm<ProcedureModule>): void {
        if (this._done) {
            this.changeState(owner, EnterLobbyProcedure);
        }
    }
}

// 阶段 3：打开主界面并播放主城背景音乐
class EnterLobbyProcedure extends procedure.ProcedureBase {
    public override onEnter(): void {
        const uiModule = FLFrameworkLaunch.getModule(ui.UIModule);
        const audioModule = FLFrameworkLaunch.getModule(AudioModule);

        void uiModule.resetPageStackAsync(1001 /* LoginOrHomePage */);
        audioModule.playBgm("bgm/theme_main", { fadeInSeconds: 1.0 });
    }
}

export function startGameProcedures(): void {
    const fsm = FLFrameworkLaunch.getModule(FsmModule);
    const proc = FLFrameworkLaunch.getModule(ProcedureModule);
    proc.initialize(fsm, new EnvInitProcedure(), new TablePreloadProcedure(), new EnterLobbyProcedure());
    proc.startProcedure(EnvInitProcedure);
}
```

---

## 工具链与自动化门禁

仓库在 [.cnb.yml](.cnb.yml) 中配置了全自动云原生持续集成与双源镜像同步，每次提交均自动执行以下质量门禁：

```bash
npm run check:jsdoc             # 公开接口中文 JSDoc 完整性门禁
npm run check:adapter           # 适配器公开导出面防越权门禁
npm run typecheck               # 框架严格类型检查 (strictNullChecks: true)
npm run typecheck:test          # 测试套件严格类型检查
npm run test:regression         # 200+ 项核心模块与极端边界回归测试
npm run build-script:release    # 构建全部 5 套隔离 Profile + 模块化 ESM + 纯净 d.ts
npm run check:no-eval           # 扫描全部构建产物与示例工程，确保 0 eval / 0 Function
npm run check:release-profiles  # 校验 package.json exports 契约与各 Profile 隔离性
npm run bench -- --check        # 运行隔离 V8 热路径微基准测试与吞吐门禁
npm run sync:templates          # 将最新构建产物同步至 Cocos / Godot / Unity 三端模板
npm run check:cocos-template    # Cocos Creator 3.8 启动模板集成门禁
npm run check:godot-commercial  # Godot 4 + GodotJS 商业启动模板编译与集成门禁
npm run check:unity-template    # Unity + PuerTS 启动模板 TypeScript 编译与集成门禁
```

---

## 📚 文档中心与资源导航

- 📖 **[文档中心总索引 (`docs/README.md`)](docs/README.md)** — 按角色与主题分类的完整文档地图
- 🚀 **[项目接入与使用指南 (`docs/project-usage-guide.zh-CN.md`)](docs/project-usage-guide.zh-CN.md)** — 五层 UI、截图冻结、网络协议桥接与工程落地细则
- 📘 **[框架全模块架构与 API 手册 (`docs/FL-Framework-Documentation.md`)](docs/FL-Framework-Documentation.md)** — 模块设计、生命周期与高频接口速查
- 📦 **[多 Profile 构建与摇树指南 (`docs/build-profiles.zh-CN.md`)](docs/build-profiles.zh-CN.md)** — 5 套构建目标与打包器摇树详解
- 🔄 **[跨引擎热更新接入指南 (`docs/hot-update-integration-guide.zh-CN.md`)](docs/hot-update-integration-guide.zh-CN.md)** — Cocos / Godot / Unity 热更部署与回滚配置
- 📊 **[真机性能面板与诊断手册 (`docs/runtime-profiler-mobile-console.zh-CN.md`)](docs/runtime-profiler-mobile-console.zh-CN.md)** — 移动端 HUD 与内存/资源排障实战
- 🗂️ **[TypeDoc 自动生成 API 参考 (`docs/api/index.html`)](docs/api/index.html)** — 全量类、接口与类型签名字典
- 📝 **[版本更新日志 (`CHANGELOG.md`)](CHANGELOG.md)** — 历次发版特性与性能优化记录

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源，可自由用于个人与商业游戏项目。

---

<div align="center">

**主仓库 (CNB)**：https://cnb.cool/godmud-2026/fl-framework · **镜像仓库 (GitHub)**：https://github.com/kakuulfox/fl-framework

如果 **FL-Framework** 对你的游戏项目有帮助，欢迎点亮一颗 ⭐ Star！

[⬆️ 回到顶部](#fl-framework)

</div>
