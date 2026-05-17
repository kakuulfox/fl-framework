# FL Framework Documentation

## 热更新文档入口

- [热更新模块框架侧功能设计](hot-update-framework-design.zh-CN.md)
- [热更新模块接入文档](hot-update-integration-guide.zh-CN.md)
- [热更新模块商业化能力评估与优化清单](hot-update-commercial-readiness.zh-CN.md)

更新日期: 2026-03-24  
仓库路径: `E:\project\cocos\workspace\godmud\fl-framework`

## 1. 项目定位

`fl-framework` 现在按“引擎无关核心 + 引擎适配层”组织。

核心目标:

- 业务逻辑只依赖 TypeScript 框架核心，不直接绑定 Cocos / Unity / Godot。
- 引擎差异通过 `Helper` / `Adapter` 下沉到接入层。
- 框架核心负责生命周期、状态机、事件、资源抽象、UI/Entity 管理、网络通道、HTTP、MVVM 等通用能力。
- 引擎层只负责资源加载、节点实例化、宿主对象绑定、平台网络对象和项目私有资源装配。

顶层导出入口: `src/fl-framework.ts`

```ts
export * from "./base/index";
export * from "./util/queue";
export * from "./util/stack";
export * from "./util/linked-list";
export * from "./util/uuid-generator";

export * as fsm from "./fsm/index";
export * as event from "./event/index";
export * as asset from "./asset/index";
export * as objectPool from "./object-pool/index";
export * as ui from "./ui/index";
export * as Entity from "./entity/index";
export * as procedure from "./procedure/index";
export * as http from "./http/index";
export * as net from "./network/index";
export * as localization from "./localization/index";
export * as helper from "./helper/index";
export * as mvvm from "./mvvm/index";
```

## 2. 架构总览

### 2.1 分层模型

```mermaid
flowchart TD
    A["Game/App"] --> B["FLFrameworkLaunch"]
    B --> C1["Core Runtime"]
    B --> C2["Feature Modules"]
    B --> C3["Engine Adapters"]

    C1 --> D1["Module Lifecycle"]
    C1 --> D2["Reference Pool"]
    C1 --> D3["Collections / Utils"]
    C1 --> D4["Async Task Queue"]

    C2 --> E1["Event"]
    C2 --> E2["FSM"]
    C2 --> E3["Procedure"]
    C2 --> E4["Task"]
    C2 --> E5["Asset"]
    C2 --> E6["ObjectPool"]
    C2 --> E7["Entity"]
    C2 --> E8["UI"]
    C2 --> E9["Network"]
    C2 --> E10["HTTP"]
    C2 --> E11["MVVM"]
    C2 --> E12["Localization"]
    C2 --> E13["Zip"]

    C3 --> F1["Asset Helper"]
    C3 --> F2["UI Helper"]
    C3 --> F3["Entity Helper"]
    C3 --> F4["Network Helper"]
```

### 2.2 模块依赖关系

- `Procedure` 依赖 `FSM`
- `UI` 依赖 `Asset`、`ObjectPool`、`IUICtrlHelper`、`IUIGroupHelper`
- `Entity` 依赖 `Asset`、`ObjectPool`、`IEntityHelper`、`IEntityGroupHelper`
- `Network` 依赖 `INetChannelHelper` 与消息处理器
- `HTTP` 是纯引擎无关模块
- `MVVM` 对外暴露为框架 API，内部为响应式封装

### 2.3 引擎边界

适合放在 `fl-framework` 核心层的能力:

- 模块生命周期
- 事件系统
- FSM / Procedure
- 对象池
- 资源请求抽象
- UI / Entity 生命周期编排
- 网络通道、RPC、心跳、消息处理器
- HTTP、Zip、MVVM

不应该直接放进核心层的能力:

- Cocos `Component` / `@ccclass`
- Unity `MonoBehaviour`
- Godot `Node` 生命周期
- 项目私有协议表、资源路径、Prefab 命名约定
- 引擎特有资源对象和场景树操作

## 3. 生命周期与模块调度

核心文件: `src/base/fl-framework-launch.ts`

### 3.1 模块获取与创建

```ts
const eventModule = FLFrameworkLaunch.getModule(event.EventModule);
const networkModule = FLFrameworkLaunch.getModule(net.NetworkModule);
```

关键行为:

- `getModule()` 如果模块已存在，直接返回现有实例。
- `createModule()` 会实例化模块并按 `priority` 插入链表。
- `createModule()` 现在会自动调用 `module.init()`，模块生命周期已经闭环。

### 3.2 主循环

```ts
FLFrameworkLaunch.update(elapseSeconds, realElapseSeconds);
```

关键行为:

- 依次调用每个模块的 `update()`
- 模块执行顺序由 `priority` 决定

默认优先级:

- `EventModule`: `100`
- `FLObjectPoolModule`: `90`
- `FsmModule`: `60`
- `ProcedureModule`: `-10`
- 其他模块: `0`

### 3.3 关闭

```ts
FLFrameworkLaunch.shutdown();
```

关键行为:

- 按逆序调用模块 `destroy()`
- 清空模块链表
- 调用 `ReferencePool.clearAll()`

## 4. 模块清单

| 命名空间 | 目录 | 说明 |
| --- | --- | --- |
| `base` | `src/base` | 模块基类、启动器、引用池、基础数据结构 |
| `event` | `src/event` | 事件订阅与派发 |
| `fsm` | `src/fsm` | 有限状态机 |
| `procedure` | `src/procedure` | 基于 FSM 的流程系统 |
| `task` | `src/task` | 任务调度 |
| `asset` | `src/asset` | 引擎无关资源加载抽象 |
| `objectPool` | `src/object-pool` | 单池 / 多池对象池 |
| `Entity` | `src/entity` | 实体加载、显示、挂接 |
| `ui` | `src/ui` | UI 组管理、打开关闭、层级编排 |
| `net` | `src/network` | 网络通道、消息编解码、RPC、心跳 |
| `http` | `src/http` | HTTP 请求、缓存、去重、并发控制 |
| `mvvm` | `src/mvvm` | 响应式数据模型 |
| `helper` | `src/helper` | Zip 等辅助能力 |
| `localization` | `src/localization` | 本地化字典、语言切换、格式化 |
| `util` | `src/util` | Queue / Stack / LinkedList / UUID 等工具 |

## 5. API 查询手册

这一节按外部使用者视角整理高频 API。完整类型成员以自动生成的 API 文档为准。

### 5.1 Base / Core

#### `FLFrameworkLaunch`

```ts
static update(elapseSeconds: number, realElapseSeconds: number): void
static shutdown(): void
static getModule<T extends FLFrameworkModule>(type: Constructor<T>): T
static createModule<T extends FLFrameworkModule>(type: Constructor<T>): T
```

#### `FLFrameworkModule`

```ts
get priority(): number
set priority(value: number)
init(): void
destroy(): void
update(elapseSeconds: number, realElapseSec: number): void
```

#### `ReferencePool`

```ts
static acquire<T extends Constructor<IReference>>(type: T): InstanceType<T>
static release(reference: IReference): void
static add<T extends Constructor<IReference>>(type: T, count: number): void
static remove<T extends Constructor<IReference>>(type: T, count: number): void
static removeAll<T extends Constructor<IReference>>(type: T): void
static clearAll(): void
static getAllReferencePoolInfos(results?: ReferencePoolInfo[]): ReferencePoolInfo[]
```

#### `FLAsyncTaskQueue`

```ts
static create(name?: string, executeMode?: FLAsyncTaskExecuteMode): FLAsyncTaskQueue
createCancellationToken(): FLAsyncTaskCancellationToken
append(name: string, runner: FLAsyncTaskRunner, weight?: number, delay?: number, priority?: number): this
appendQueue(queue: FLAsyncTaskQueue, weight?: number | null): this
appendTask<T extends Constructor<FLAsyncTaskBase>>(...): FLAsyncTaskBase
run(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean>
cancel(): void
clear(): void
```

### 5.2 Event 模块

入口: `event.EventModule`

```ts
get eventHandlerCount(): number
get eventCount(): number
count(id: Symbol): number
check(id: Symbol, handler: FLEventHandler<GameEventArgs>): boolean
subscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void
unsubscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void
setDefaultHandler(handler: FLEventHandler<GameEventArgs>): void
fire(sender: Object, eventArgs: GameEventArgs): void
fireNow(sender: Object, eventArgs: GameEventArgs): void
```

说明:

- `count(id)` 现在正确返回 `number`
- `destroy()` 会调用 `shutdown()`

### 5.3 FSM 模块

入口: `fsm.FsmModule`

#### `IFsmModule` / `FsmModule`

```ts
get count(): number
hasFsm<T>(type: Constructor<T>, name?: string): boolean
getFsm<T>(type: Constructor<T>, name?: string): IFsm<T>
getAllFsms(outList?: FsmBase[]): FsmBase[]
createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>
createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>
destroyFsm<T>(type: Constructor<T>, name?: string): boolean
destroyFsm(fsm: FsmBase): boolean
destroyFsm<T>(fsm: IFsm<T>): boolean
```

#### `IFsm<T>` / `Fsm<T>`

```ts
get name(): string
get fullName(): string
get owner(): T
get fsmStateCount(): number
get isRunning(): boolean
get isDestroyed(): boolean
get currentState(): FsmState<T>
get currentStateTime(): number

start<TState extends Constructor<FsmState<T>>>(state: TState): void
hasState<TState extends Constructor<FsmState<T>>>(state: TState): boolean
getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T>
getAllStates(outList?: FsmState<T>[]): FsmState<T>[]
update(elapseSeconds: number, realElapseSeconds: number): void

hasData(key: string): boolean
getData<TData extends Variable = Variable>(key: string): TData
setData<TData extends Variable = Variable>(key: string, value: TData): void
removeData(key: string): boolean
```

#### `FsmState<T>`

```ts
onInit(fsm: IFsm<T>): void
onEnter(fsm: IFsm<T>): void
onExit(fsm: IFsm<T>, isShutdown: boolean): void
onUpdate(fsm: IFsm<T>, elapseSeconds: number, realElapseSeconds: number): void
onDestroy(fsm: IFsm<T>): void
```

说明:

- 重名 FSM 检测已按 `(ownerType, fsmName)` 维度处理
- `destroy()` 会调用 `shutdown()`

### 5.4 Procedure 模块

入口: `procedure.ProcedureModule`

```ts
get currentProcedure(): ProcedureBase
get currentProcedureStayTime(): number
initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void
startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void
hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean
getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase
update(elapseSeconds: number, realElapseSec: number): void
```

说明:

- `ProcedureModule.update()` 现在会驱动内部 FSM

### 5.5 Task 模块

入口: `task.TaskManager`

```ts
get count(): number
createTask<T extends TaskBase>(task: Constructor<T>, priority?: number): T
cancelTask(serialId: number, reason?: string): boolean
cancelTask(task: TaskBase, reason?: string): boolean
cancleAllTasks(reason: string): void
```

任务基类:

```ts
get serialId(): number
get status(): TaskStatus
get priority(): number
onCreated(): void
onStarted(): void
onUpdate(elapseSeconds: number, realElapseSeconds: number): void
onCompleted(reason: string): void
onFailure(reason: string): void
onCancel(reason: string): void
```

### 5.6 Asset 模块

入口: `asset.FLAssetModule`

```ts
getAsset(assetName: string): Object
getAsset<T>(assetName: string): T
getAsset(bundleName: string, assetName: string): Object
getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T

loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, cb: FLLoadCompleteCallback): void
loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>

loadRemote<T>(url: string, cb: FLLoadCompleteCallback, ext?: Object): void
loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>

loadBundle(bundleName: string, cb: FLLoadCompleteCallback): void
loadBundleAsync<T>(bundleName: string): Promise<T>

loadPrefab(bundleName: string, assetName: string, cb: FLLoadCompleteCallback): void
loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>

addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void
```

`FLAssetHandle<T>`:

```ts
get asset(): T
get status(): FLLoadAssetStatus
get isSucceed(): boolean
get duration(): number
get error(): Error
```

当前实现要点:

- 资源缓存已内建到核心层
- 缓存键改为组合键: `kind:bundleName:assetName:typeName`
- 当前兼容保留了按裸 `assetName` 查询的回退能力

### 5.7 Object Pool 模块

入口: `objectPool.FLObjectPoolModule`

```ts
get count(): number
hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean
getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T>
getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[]
getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[]

createSingleSpawnObjectPool<T extends FLObjectBase>(...): IObjectPool<T>
createMultiSpawnObjectPool<T extends FLObjectBase>(...): IObjectPool<T>
destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean
```

`IObjectPool<T>`:

```ts
register(object: T, spawned: boolean): void
canSpawn(name?: string): boolean
spawn(name?: string): T
unspawn(object: T | Object): void
setLocked(target: T | Object, locked: boolean): void
setPriority(target: T | Object, priority: number): void
releaseObject(object: T | Object): void
release(toReleaseCount?: number, callback?: ReleaseObjectFilterCallback<T>): void
releaseAllUnused(): void
```

### 5.8 Entity 模块

入口: `Entity.EntityModule`

核心事件:

- `showEntitySuccess`
- `showEntityFailure`
- `showEntityUpdate`
- `showEntityDependencyAsset`
- `hideEntityComplete`

核心 API:

```ts
setObjectPoolManager(objectPoolManager: IObjectPoolModule): void
setFLAssetManager(assetManager: IFLAssetModule): void
setEntityHelper(entityHelper: IEntityHelper): void

hasEntityGroup(name: string): boolean
getEntityGroup(name: string): IEntityGroup
getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[]
addEntityGroup(name: string, autoRelease: number, capacity: number, expire: number, priority: number, helper: IEntityGroupHelper): boolean

hasEntity(entityId: number | string): boolean
getEntity(entityId: number | string): IEntity
getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[]
getAllLoadedEntities(outList?: IEntity[]): IEntity[]
getAllLoadingEntityIds(outList?: number[]): number[]

showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void
hideEntity(entityId: number, userData?: Object): void
hideEntity(entity: IEntity, userData?: Object): void
hideAllLoadedEntities(userData?: Object): void

attachEntity(child: number | IEntity, parent: number | IEntity, userData?: Object): void
detachEntity(child: number | IEntity, userData?: Object): void
detachChildEntities(parent: number | IEntity, userData?: Object): void
```

当前实现要点:

- `addEntityGroup()` 成功路径返回值已补齐
- `EntityInfo.getChildEntities()` 返回语义已修复
- 错误信息构造已修复，不再依赖错误的 `error.ToString()`

### 5.9 UI 模块

入口: `ui.UIModule`

核心事件:

- `openUICtrlSuccess`
- `openUICtrlFail`
- `openUICtrlUpdate`
- `openUICtrlDependencyAsset`
- `closeUICtrlComplete`

核心 API:

```ts
setObjectPoolModule(objectPoolManager: IObjectPoolModule): void
setAssetModule(assetManager: IFLAssetModule): void
setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void

addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean
getUIGroup(uiGroupName: string): IUIGroup
getAllUIGroups(outList?: IUIGroup[]): IUIGroup[]

openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number
openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): Promise<IUICtrl>
closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void
closeUICtrl(serialId: number, userData?: Object): void
closeAllLoadedUICtrls(userData?: Object): void
closeAllLoadingUICtrls(): void
activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void
getUICtrl(serialId: number): IUICtrl | null
```

当前实现要点:

- `UIGroup.update()` 的暂停判断逻辑已修复
- `getUICtrl()` 会遍历所有 group，而不是在第一个 group 提前返回
- 打开 UI 失败时会正确进入失败回调并做资源释放

### 5.10 Network 模块

入口: `net.NetworkModule`

#### `INetworkModule`

```ts
get channelCount(): number
hasNetChannel(channelId: number): boolean
getNetChannel(channelId: number): INetChannel
getAllNetChannel(outList?: INetChannel[]): INetChannel[]
destroyNetChannel(channelId: number): boolean
createNetChannel(channelId: number, helper: INetChannelHelper, rpcTimeout: number): INetChannel
```

#### `INetChannel`

```ts
connect(address: string, protocols?: string | string[]): Promise<boolean>
close(): void
send<T extends IMessage>(messageObject: T): void
sendAsync<TResult extends IResponseMessage>(messageObject: any, rpcTimeout?: number): Promise<TResult>

registerSendHandler(handler: IMessageSendHandler): void
registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void
registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void
registerMessageCompressHandler(handler: IMessageCompressHandler): void
registerMessageDecompressHandler(handler: IMessageDecompressHandler): void
registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void
registerSendHeartHandler(handler: IMessageHeartbeatHandler): void
registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void
```

#### `INetChannelHelper`

```ts
get binaryType(): BinaryType
init(channel: INetChannel): void
shutDown(): void
prepareConnect(): void
sendHeartBeat(): boolean
deserializeMessageHeader(data: NetDataType): boolean
deserializeMessageBody(data: NetDataType, messageObject: NetResponseObject): any
serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean
```

#### 当前内置 Helper

- `net.helper.BaseNetworkChannelHelper`
- `net.helper.StringNetworkChannelHelper`
- `net.protobuf.ProtobufNetworkChannelHelper`

#### 网络装饰器

```ts
@cmd(cmdId)
@handler
@message(cmdId)
```

当前实现要点:

- `NetChannelBase` 已补齐心跳注册、超时处理、RPC 等待队列清理
- `close()` 会清理发送队列和等待中的 RPC 请求
- `active` 状态变化会触发 `onNetChannelActiveChanged`
- `WebNetSocket.close()` / `shutDown()` 已实现
- `NetworkModule.destroy()` 会调用 `shutdown()`，`shutdown()` 会真正销毁全部 channel
- `getAllNetChannel(outList)` 现在会先清空 `outList`

### 5.11 protobuf 网络扩展

目录: `src/network/extensions/protobuf`

导出入口:

```ts
export * as protobuf from "./extensions/protobuf/index";
```

导出类型:

```ts
ProtobufNetworkChannelHelper
ProtobufMessageSendHandler
ProtobufMessageReceiveHeaderHandler
ProtobufMessageReceiveBodyHandler
```

实现特征:

- 运行时依赖: `protobufjs`
- `binaryType` 为 `"arraybuffer"`
- 使用固定头部格式: `1 + 4 + 2 + 4 + 4`
- 头部字段顺序:
  - `compressedFlag: uint8`
  - `bodyLength: int32`
  - `cmd: int16`
  - `rpcCallId: int32`
  - `errorCode: int32`
- `initProtocol(pbJson)` 使用 `protobufjs.Root.fromJSON`
- 自动建立 `MessageEnum` 的双向映射

消息名映射规则:

- `CMD_LOGIN_RQ` -> `LoginRq`
- `CMD_LOGIN_RS` -> `LoginRs`
- `SYNC_ROLE_INFO_PUSH` -> `SyncRoleInfoPushRs`

典型接入方式:

```ts
import * as fl from "./src/fl-framework";

const networkModule = fl.FLFrameworkLaunch.getModule(fl.net.NetworkModule);
const helper = new fl.net.protobuf.ProtobufNetworkChannelHelper();

helper.initProtocol(pbJson);

const channel = networkModule.createNetChannel(1, helper, 10000);
await channel.connect("ws://127.0.0.1:8080");
```

迁移边界:

- 可以迁入核心: 通道、编解码、消息处理器、心跳、RPC
- 不应迁入核心: `FLNetworkManager`、Cocos `Component` 外壳、项目私有协议资源装配

### 5.12 HTTP 模块

入口: `http.HttpModule`

```ts
maxConnectionPerServer: number
requestTimeout: number

request<T>(
  url: string,
  method: HttpMethod,
  responseType?: HttpResponseType,
  params?: any,
  headers?: HttpRequestHeaders,
  timeout?: number,
  dedupe?: boolean,
  cache?: boolean | number,
  cacheKey?: string
): Promise<T | null>

get<T>(
  url: string,
  responseType?: HttpResponseType,
  headers?: HttpRequestHeaders,
  timeout?: number,
  cache?: boolean | number,
  cacheKey?: string
): Promise<T | null>

post<T>(
  url: string,
  responseType?: HttpResponseType,
  params?: any,
  headers?: HttpRequestHeaders,
  timeout?: number,
  cache?: boolean | number,
  cacheKey?: string
): Promise<T | null>

removeCache(key: string): void
clearCache(): void
```

当前实现要点:

- 去重请求会复用 pending promise，并返回克隆结果
- 缓存命中返回克隆结果，不会直接暴露内部缓存对象
- 等待队列存储的是“启动函数”，不是已经发出的 Promise
- `_processingCount` 会严格控制实时并发数
- `destroy()` 会清空等待队列、pending 请求和缓存

### 5.13 MVVM 模块

入口: `mvvm.MVVM`, `mvvm.createMVVM`

```ts
subscribe(property, callback, context?, options?): () => void
subscribeArrayElement(arrayKey, index, callback, context?, options?): () => void
subscribeComputed(computedFn, callback, context?, options?): () => void

updateModel(updates): void
updateProperty(property, value): void

toRaw(value): any
toRawShallow(value): any
getRawValue(property): any
getRawValueShallow(property): any
getRawModel(): M
getRawModelShallow(): M

unSubscribeByContext(context): void
unSubscribeByProperty(property): void
unSubscribeByContextAndProperty(context, property): void
unSubscribeAll(): void
destroy(): void
```

辅助导出:

```ts
isMVVM(obj): boolean
isObservableObject(obj): boolean
observableArray<T>(initial?: T[]): T[]
observableMap<K, V>(initial?): ObservableMap<K, V>
observableSet<T>(initial?): ObservableSet<T>
```

### 5.14 Localization / Helper / Utils

#### Localization

入口: `localization.LocalizationModule`

```ts
get language(): LanguageType
get fallbackLanguage(): LanguageType

setLocalizationHelper(helper: ILocalizationHelper): void
setLocalizationSource(source: ILocalizationSource): void
setLocalizationStorage(storage: ILocalizationStorage): void
useSystemLanguage(defaultLanguage?: LanguageType): LanguageType
setLanguage(language: LanguageType): void
setFallbackLanguage(language: LanguageType): void

hasText(key: string, language?: LanguageType): boolean
getText(key: string, language?: LanguageType, defaultValue?: string): string
format(key: string, args?: LocalizationFormatArgs, language?: LanguageType, defaultValue?: string): string

setText(language: LanguageType, key: string, value: string): void
addTexts(language: LanguageType, texts: LocalizationTextMap, replace?: boolean): void
removeText(language: LanguageType, key: string): boolean
clearTexts(language?: LanguageType): void

loadTextsAsync(language?: LanguageType, replace?: boolean): Promise<LocalizationTextMap>
reloadCurrentLanguageTextsAsync(replace?: boolean): Promise<LocalizationTextMap>
restoreLanguageAsync(defaultLanguage?: LanguageType): Promise<LanguageType>
persistLanguageAsync(): Promise<void>
```

实现要点:

- 当前语言与兜底语言分离，默认兜底语言为 `LanguageType.English`
- 支持从 `ILocalizationHelper.systemLanguageType` 自动选择系统语言
- 提供 `languageChangedEvent`
- 支持通过 `ILocalizationSource` 异步加载语言文本
- 支持通过 `ILocalizationStorage` 恢复和持久化语言选择
- 内置 `JsonLocalizationSource`、`RemoteLocalizationSource` 两个示例数据源实现
- 内置 `BrowserLocalizationStorage` 作为浏览器环境示例持久化实现
- 支持按语言批量注入文本表
- 支持位置参数格式化: `{0}`、`{1}`
- 支持命名参数格式化: `{playerName}`、`{count}`

#### Zip

```ts
FLZip.setZipHelper(zipHelper: IFLZipHelper): void
FLZip.unzip<T extends FLZipOutputType>(
  buffer: ArrayBuffer,
  dataType: T,
  onProgress?,
  unzipFiles?
): Promise<Record<string, FLZipOutputByType[T]>>
```

#### Utils

- `Queue<T>`: `enqueue/dequeue/peek/contains/forEach/map/filter/batchEnqueue/batchDequeue`
- `Stack<T>`: `push/pop/peek/isEmpty/clear`
- `LinkedList<T>`: `addFirst/addLast/addBefore/addAfter/remove/find/findAll/copyTo/toArray`
- `UUIDGenerator.getNextUUID(name: string): number`

## 6. 自动 API 文档

自动 API 文档已经接入构建链。

### 6.1 工具链

- 文档工具: `typedoc`
- 配置文件: `typedoc.json`
- 输出目录: `docs/api`

### 6.2 命令

```bash
npm run docs:api
```

只生成 API 文档。

```bash
npm run build-script
```

走 `gulp build`，会依次执行:

1. TypeScript 编译
2. Rollup 打包
3. Uglify 压缩
4. `.d.ts` 合并
5. TypeDoc API 文档生成

### 6.3 入口与产物

- TypeDoc 入口: `src/fl-framework.ts`
- API 首页: `docs/api/index.html`

### 6.4 当前状态

- API 文档可正常生成
- 当前构建链路下 TypeDoc 警告已清零
- `npm run build-script` 会稳定产出 `docs/api/index.html`

## 7. 本轮已完成的修复与增强

### 7.1 生命周期与基础设施

- `FLFrameworkLaunch.createModule()` 自动调用 `init()`
- `EventModule.destroy()` 调用 `shutdown()`
- `FsmModule.destroy()` 调用 `shutdown()`
- `NetworkModule.destroy()` 调用 `shutdown()`
- `ProcedureModule.update()` 驱动内部 FSM
- `FLFrameworkLinkedListRange` 迭代语义已修复
- `FLFrameworkMultiMap` 迭代逻辑已修复

### 7.2 Network

- 修复 `NetChannelBase` 心跳、超时、关闭后的状态清理
- 修复 `WebNetSocket.close()` / `shutDown()`
- 修复 `WebSocketChannel.connect()` 关闭回调与异常路径
- 新增 `BaseNetworkChannelHelper`
- 新增 `StringNetworkChannelHelper`
- 新增可选 `protobuf` 扩展层

### 7.3 Asset / UI / Entity / HTTP

- 资产缓存键升级为组合键
- `getAsset()` 支持 bundle 维度查询
- `UIModule.getUICtrl()` 遍历全部 group
- `UIModule.getAllUIGroups(outList)` 会先清空输出数组
- UI 打开失败会正确执行失败回调和资源释放
- `EntityGroup` / `EntityModule` 多处返回值和异常处理已修复
- `HttpModule` 已改为严格并发控制 + 缓存克隆 + 请求去重

### 7.4 文档与编码治理

- 新增 `.editorconfig`
- 新增 `.gitattributes`
- `tsconfig.json` 已按 UTF-8 友好配置整理
- 新增 `typedoc.json`
- `gulp build` 现已接入 API 文档生成

### 7.5 Localization 与适配模板

- `LocalizationModule` 已补齐 `languageChangedEvent`
- Localization 已补齐 `ILocalizationSource` / `ILocalizationStorage` 扩展接口
- 新增 `JsonLocalizationSource`、`RemoteLocalizationSource`、`BrowserLocalizationStorage` 示例实现
- `adapter/cocos` 已整理为可直接参考的多目录模板
- `adapter/unity`、`adapter/godot` 已补齐 bootstrap、asset、ui、entity、network 骨架
- Unity / Godot 模板已补入 UI Ctrl、Entity 基类与 network codec seam 示例

## 8. 现阶段优化建议

这里列的是“当前仍值得做”的事项，不包含已经完成的修复。

### P1

1. 统一顶层导出命名风格
   - 当前 `Entity` 命名空间是大写，其余大多为小写。

### P2

1. 扩展更多标准化适配模板目录
   - 当前已提供 `cocos / unity / godot`，后续可按需要继续补 Unreal、LayaAir 等模板。

2. 清理历史乱码注释
   - 编码治理已经落地，但仓库里仍有旧注释内容需要逐步替换。

3. 完善包发布元数据
   - 建议后续继续明确 `exports`、`module`、`types` 等字段，减少不同打包器的兼容成本。

## 9. 推荐接入方式

### 9.1 Cocos

- 资源加载适配 `IFLLoadAssetAgentHelper`
- UI 节点控制适配 `IUICtrlHelper` / `IUIGroupHelper`
- Entity 节点与挂接适配 `IEntityHelper` / `IEntityGroupHelper`
- 网络上层保留 `Component` 外壳，核心逻辑下沉到 `fl-framework`
- 可直接从 `adapter/cocos` 模板目录开始接入，而不是从零手写适配层

### 9.2 Unity / Godot

- 如果运行时不直接执行 TS，建议走桥接层
- 接入重点是实现 Helper 接口，而不是复制 Cocos 目录结构

### 9.3 适配模板

当前仓库已提供:

- `adapter/cocos`
- `adapter/unity`
- `adapter/godot`

模板包含:

- 适配绑定入口
- 资源加载 Helper 骨架
- UI Helper / UIGroup Helper 骨架
- UI Ctrl 基类骨架
- Entity Helper / EntityGroup Helper 骨架
- Entity 基类骨架
- Network bootstrap / helper / codec seam 示例

这些文件是接入模板，不是可直接上线的运行时代码。

## 10. 文档使用建议

查框架时建议按这个顺序:

1. 先看本文件，理解模块边界和主 API。
2. 再看 `docs/api/index.html`，查完整类型签名。
3. 最后回到 `src/` 看具体实现和扩展点。
