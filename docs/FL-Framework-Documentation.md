# FL-Framework 架构与全模块 API 参考手册

> 对应版本：`v1.5.1` · 更新日期：`2026-12-07`  
> 配套阅读：[返回文档中心](README.md) · [项目接入与使用指南](project-usage-guide.zh-CN.md) · [多 Profile 构建指南](build-profiles.zh-CN.md)

---

## 1. 架构分层

`fl-framework` 按“引擎无关核心 + Profile 引擎适配层 + 按需子包”三层组织：

- **核心层**：业务代码只从 `"fl-framework"` 及 `"fl-framework/<subpath>"` 导入公开接口，开启 `strictNullChecks: true`。
- **无动态代码生成**：核心与各子包（含 `protobuf` 与 `mvvm`）均不使用 `eval` 或 `new Function`，由 `npm run check:no-eval` 扫描校验。
- **构建隔离**：按 5 套 Profile（`cocos` / `godot` / `unity` / `core` / `all`）分别输出运行产物、模块化 `esm/` 目录与独立 `.d.ts` 类型声明。

### 1.1 架构分层图

```mermaid
flowchart TD
    A["下游游戏业务层 (Gameplay / UI / Procedures)"] --> B["公开包入口 (fl-framework & 子包)"]
    B --> C1["基础设施底座 (Base / Pools / Collections / Diagnostics)"]
    B --> C2["通用业务核心模块 (18 个零引擎依赖模块)"]
    B --> C3["按需扩展子包 (datatable / protobuf / mvvm / hot-update / minigame / profiler)"]
    C2 --> D["宿主适配层 (Cocos 3.8 / Godot 4 GodotJS / Unity PuerTS / MiniGame)"]
    C3 --> D
```

### 1.2 公开导入入口一览

```ts
// 1. 核心主包（含引擎对应 Profile 适配入口）
import {
    FLFrameworkLaunch,
    ReferencePool,
    event,
    fsm,
    procedure,
    FsmModule,
    ProcedureModule,
    TimerModule,
    AudioModule,
    StorageModule,
    ResilientStorageBackend,
    RedDotModule,
    GuideModule,
    RuntimeDiagnosticsModule,
    asset,
    objectPool,
    ui,
    VirtualListController,
    Entity,
    net,
    http,
    localization,
    task,
    taskInfra
} from "fl-framework";

// 2. 六大按需子包（不引入不占首包体积）
import { DataTableModule, composeDataTableKey } from "fl-framework/datatable";
import { protobuf } from "fl-framework/protobuf";
import { observable, computed, autorun, MVVMViewBinder } from "fl-framework/mvvm";
import { FLHotUpdateService } from "fl-framework/hot-update";
import { installMiniGameAdapters } from "fl-framework/minigame";
import { installRuntimeProfiler } from "fl-framework/profiler";
```

---

## 2. 模块生命周期与优先级调度

核心入口：`FLFrameworkLaunch`（位于 `src/base`）

```ts
// 获取或懒创建模块（内部具备构造函数 Map 缓存，稳态 O(1)）
const eventModule = FLFrameworkLaunch.getModule(event.EventModule);

// 宿主引擎每帧驱动（仅轮询 needsUpdate === true 的模块）
FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);

// 系统低内存告警时统一向已实现 onLowMemory 的模块（Asset / ObjectPool / Http 等）广播回收
FLFrameworkLaunch.notifyLowMemory("warning");

// 游戏退出或重启时逆序销毁全部模块并清空引用池（同时自增 FLFrameworkLaunch.sessionVersion）
FLFrameworkLaunch.shutdown();
```

### 默认模块更新优先级（数值越大越先执行 `update`，关闭时按逆序 `destroy`）

| 模块 | 默认 `priority` | 设计原因 |
| :--- | :---: | :--- |
| `EventModule` | `100` | 最先消费跨帧事件队列，确保本帧后续系统拿到最新事件结果 |
| `FLObjectPoolModule` | `90` | 优先维护实例池状态与过期检查 |
| `DataTableModule` | `85` | 高于业务 UI/Entity，确保关闭时配表晚于业务层卸载 |
| `FsmModule` | `60` | 驱动所有有限状态机实例步进 |
| `TimerModule` | `50` | 在普通业务模块前推进受控帧时钟与倒计时回调 |
| 其它业务模块（`UI`/`Entity`/`Audio`/`Asset`/`Network`/`Http` 等） | `0` | 常规模块更新层 |
| `ProcedureModule` | `-10` | 在本帧基础模块就绪后执行宏观流程状态判定与切换 |

---

## 3. 核心主包模块 API 速查

### 3.1 基础容器与池化底座 (`base` / `util`)

#### `ReferencePool`（零分配对象引用池）
```ts
ReferencePool.acquire<T extends Constructor<IReference>>(type: T): InstanceType<T>
ReferencePool.release(reference: IReference): void
ReferencePool.add<T extends Constructor<IReference>>(type: T, count: number): void
ReferencePool.removeAll<T extends Constructor<IReference>>(type: T): void
ReferencePool.clearAll(): void
ReferencePool.getAllReferencePoolInfos(outResults?: ReferencePoolInfo[]): ReferencePoolInfo[]
```

#### `FLAsyncTaskQueue`（可取消/带权重进度的异步任务链，`taskInfra.FLAsyncTaskQueue`）
```ts
const queue = taskInfra.FLAsyncTaskQueue.create("boot-preload");
queue.append("load-config", async (token) => { /* ... */ }, 30);
await queue.run((progress, stepName) => console.log(stepName, progress));
```

#### 高性能基础数据结构 (`util`)
- `Queue<T>`：2 的幂次环形缓冲区，`enqueue` / `dequeue` / `peek` 严格 `O(1)`。
- `Stack<T>`、`FLFrameworkLinkedList<T>`（内置链表节点池复用）、`DisposableGroup`、`UUIDGenerator`。

---

### 3.2 事件模块 (`event.EventModule`)

```ts
subscribe<T extends GameEventArgs>(id: symbol, handler: FLEventHandler<T>, owner?: object | string): () => void
unsubscribe<T extends GameEventArgs>(id: symbol, handler: FLEventHandler<T>): void
tryUnsubscribe<T extends GameEventArgs>(id: symbol, handler: FLEventHandler<T>): boolean
unsubscribeByOwner(owner: object | string): number
fire(sender: object | null, eventArgs: GameEventArgs): void
fireNow(sender: object | null, eventArgs: GameEventArgs): void
count(id: symbol): number
check<T extends GameEventArgs>(id: symbol, handler: FLEventHandler<T>): boolean
```
- `subscribe` 返回幂等退订闭包 `() => void`；传入 `owner` 后可通过 `unsubscribeByOwner(owner)` 批量退订该宿主关联的监听。

---

### 3.3 有限状态机与流程模块 (`FsmModule` & `ProcedureModule`)

```ts
// FsmModule
createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>
getFsm<T>(type: Constructor<T>, name?: string): IFsm<T>
destroyFsm<T>(type: Constructor<T>, name?: string): boolean

// ProcedureModule
initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void
startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void
get currentProcedure(): ProcedureBase
get currentProcedureStayTime(): number
```

---

### 3.4 受控帧定时器 (`TimerModule` / `timer`)

```ts
once(delaySeconds: number, callback: TimerCallback, options?: TimerScheduleOptions): ITimerHandle
loop(intervalSeconds: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle
repeat(intervalSeconds: number, repeatCount: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle
everyFrame(callback: TimerCallback, options?: TimerEveryFrameOptions): ITimerHandle
countdown(durationSeconds: number, stepSeconds: number, onTick: CountdownTickCallback, onComplete?: () => void, options?: TimerCountdownOptions): ITimerHandle
waitSeconds(delaySeconds: number, options?: TimerWaitOptions): Promise<boolean>

pause(): void / resume(): void
pauseGroup(group: string): void / resumeGroup(group: string): void
setGroupTimeScale(group: string, timeScale: number): void
cancel(timerId: number): boolean
cancelByOwner(owner: object | string): number
cancelGroup(group: string): number
dumpDiagnosticsSnapshot(maxSampleCount?: number): TimerDiagnosticsSnapshot
```
- 支持 `group` 独立时间缩放（如战斗慢动作 `0.2x`）、`useUnscaledTime: true` 真实帧时钟以及 `AbortSignal` 取消联动。

---

### 3.5 跨引擎 5 总线音频模块 (`AudioModule` / `audio`)

```ts
setBackend(backend: IAudioBackend): void
setAssetModule(assetModule: IFLAssetModule | null, defaultBundle?: string, defaultAssetType?: Constructor<Object>): void
bindStorage(storageModule: StorageModule, options?: AudioStorageBindingOptions): void

setVolume(channel: AudioChannelName, volume: number): void // Master | BGM | SFX | Voice | UI
setMuted(channel: AudioChannelName, muted: boolean): void
getEffectiveVolume(channel: AudioChannelName): number

playBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle
pushBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle
popBgm(crossfadeSeconds?: number): IAudioHandle | null
stopBgm(fadeOutSeconds?: number): void

playSfx(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle
playUiSound(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle
playVoice(source: AudioAssetSource, options?: VoicePlayOptions): IAudioHandle

stopByOwner(owner: object | string): number
setAppFocused(focused: boolean): void
dumpDiagnosticsSnapshot(): AudioDiagnosticsSnapshot
```

---

### 3.6 资源管理与作用域防泄漏 (`asset.FLAssetModule`)

```ts
loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>
loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>
loadBundleAsync<T>(bundleName: string): Promise<T>
loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>

retainLoadedAsset<T extends Object>(assetOrKey: T | string, scopeOrId: IAssetScope | string): IAssetLease<T> | null
releaseAsset(assetOrLease: Object | string | IAssetLease, scopeOrId?: IAssetScope | string): boolean
registerRuntimeAsset<T extends Object>(assetName: string, runtimeAsset: T, options?: IRuntimeAssetRegistrationOptions<T>): string

setAssetBudgetProfile(profile: IAssetBudgetProfile | null): void
runLowMemoryCleanup(level?: AssetLowMemoryLevel): IAssetLowMemoryCleanupResult
dumpDiagnosticsSnapshot(options?: IAssetDiagnosticsSnapshotOptions): IAssetDiagnosticsSnapshot
```

---

### 3.7 对象池模块 (`objectPool.FLObjectPoolModule`)

```ts
createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expireTime?: number, priority?: number): IObjectPool<T>
createMultiSpawnObjectPool<T extends FLObjectBase>(...): IObjectPool<T>
// IObjectPool<T>: register / canSpawn / spawn / unspawn / setLocked / setPriority / releaseAllUnused
```

---

### 3.8 五层商业 UI 与虚拟列表 (`ui.UIModule` & `VirtualListController`)

```ts
// 页面路由栈（Page 层）
pushPageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>
replacePageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>
popPage(userData?: Object): boolean
popToPage(UIID: number, userData?: Object): boolean
popToRoute(routeKey: string, userData?: Object): boolean
resetPageStackAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>

// 通用弹窗与层级打开/关闭
openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>
closeUICtrl(serialIdOrCtrl: number | IUICtrl, userData?: Object): void
closeTopmostUserClosableUICtrl(trigger: "mask" | "back" | "escape" | "button", userData?: Object): boolean
setFreezeBackend(backend: IUIFreezeBackend | null): void
dumpDiagnosticsSnapshot(): IUIDiagnosticsSnapshot
```

`VirtualListController<T>`：支持单列固定高、多列网格（`columns > 1`）及不定高（`itemSizeResolver`，内部采用 `Float64Array` 前缀和与二分查找）。

---

### 3.9 实体模块 (`Entity.EntityModule` / `entity.EntityModule`)

```ts
addEntityGroup(name: string, autoRelease: number, capacity: number, expire: number, priority: number, helper: IEntityGroupHelper): boolean
showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void
hideEntity(entityIdOrInstance: number | IEntity, userData?: Object): void
attachEntity(child: number | IEntity, parent: number | IEntity, userData?: Object): void
detachEntity(child: number | IEntity, userData?: Object): void
```

---

### 3.10 网络与 HTTP 模块 (`net.NetworkModule` & `http.HttpModule`)

- **`NetworkModule`**：支持 `WebSocketChannel` 与基于字节流拆包的 `StreamNetChannel`（`LengthPrefixedPacketFramer`），内置 `sequence` 超时 RPC（`sendAsync`）、心跳检测与重连策略。
- **`HttpModule`**：支持可替换 `IHttpTransportBackend`（XHR / 小游戏 `RequestTask`），提供 `get<T>` / `post<T>` / `requestResult`、在途相同 GET 请求合并去重与 `maxCacheEntries` 有界 FIFO 缓存。

---

### 3.11 分级存储与双槽防篡改后端 (`StorageModule` & `ResilientStorageBackend`)

```ts
const storage = FLFrameworkLaunch.getModule(StorageModule);
storage.setBackend(new ResilientStorageBackend(innerBackend, {
    secret: "hmac-secret-key",
    enableDualSlotBackup: true,
    allowLegacyPlaintext: false
}));
storage.setDefaultScope({ scope: StorageScopeType.Role, accountId: "acc1", roleId: "role1" });
storage.setJson("hero_equip", { weaponId: 1001 });
const equip = storage.getJson<{ weaponId: number }>("hero_equip");
```

---

### 3.12 红点树、新手引导与多语言 (`RedDotModule` / `GuideModule` / `LocalizationModule`)

- **`RedDotModule`**：注册叶子提供函数（`registerLeaf`），通过 `markDirty(path)` 触发按深度分桶的单波次向上聚合通知。
- **`GuideModule`**：配置步骤流转与前置条件守卫，自动将已完成引导 ID 持久化至 `StorageModule`。
- **`LocalizationModule`**：支持主语言 + 兜底语言回退链、`{0}` 位置参数与 `{playerName}` 具名参数格式化，以及异步词表源 `ILocalizationSource`。

---

## 4. 按需扩展子包速查

| 子包入口 | 核心导出符号 | 说明 |
| :--- | :--- | :--- |
| `fl-framework/datatable` | `DataTableModule`, `DataTable`, `composeDataTableKey` | `O(1)` 主键/唯一/分组索引、并发去重懒加载、启动期跨表外键校验（`validateAllOrThrow`）、影子表事务热替换（`applyHotPatch`） |
| `fl-framework/protobuf` | `protobuf.ProtobufNetworkChannelHelper` 等 | 基于 `protobufjs/light` + 闭包反射编解码，无 `eval` / `Function` |
| `fl-framework/mvvm` | `observable`, `computed`, `autorun`, `MVVMDataBase`, `MVVMViewBinder` | 纯代理/属性描述器响应式模型与视图自动解绑绑定器 |
| `fl-framework/hot-update` | `FLHotUpdateService`, `ManifestFileHotUpdateBackend`, `HotUpdateSpeedTracker`, `formatHotUpdateSpeed`, `formatHotUpdateEta`, 各引擎 `create*HotUpdateService` | 统一差分比对、断点续传、滑动窗口实时网速/ETA 计算、版本槽隔离、发布门控与启动失败自动回滚 |
| `fl-framework/minigame` | `installMiniGameAdapters`, `MiniGameHttpTransportBackend`, `createMiniGameSocketFactory`, `MiniGameStorageBackend` | 一行代码接管微信 / 抖音 / 支付宝 / 快游戏网络、存储与前后台/低内存告警生命周期 |
| `fl-framework/profiler` | `installRuntimeProfiler`, `RuntimeProfilerModule`, `RuntimeCommandRegistry`, `parseRuntimeCommandLine` | 真机悬浮 HUD、多面板实时运行态诊断台与可扩展调试命令台（`registerCommand` / `"commands"` 面板） |

---

## 5. CLI 工程工具与自动 API 文档生成

```bash
# 查看构建产物与各 Profile 体积摘要
npx fl-framework info

# 一键生成三端商业启动工程
npx fl-framework create --engine <cocos|godot|unity> --name <game-name> --target <dir>

# 自动识别下游项目引擎类型并同步对应 Profile 产物与纯净 .d.ts
npx fl-framework sync --target <project-dir>

# 离线编译 CSV/TSV/JSON 配表并生成强类型 TypeScript 定义
npx fl-framework gen-table --src <csv-dir> --out-json <json-dir> --out-ts <tables.ts>

# 生成跨引擎热更新差分清单 (version.manifest + project.manifest)
npx fl-framework manifest --src <build-dir> --out <manifest-dir> --version <ver> --url <cdn-url>

# 重新生成 TypeDoc HTML API 字典 (输出至 docs/api/index.html)
npm run docs:api
```
