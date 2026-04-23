# 运行时诊断与玩家可视化调试模块

> 日期：2026-04-21
> 关联 change：`runtime-diagnostics-debug-module`

## 1. 背景

框架之前已经具备资源诊断图、UI / Entity / Network 的局部查询接口，以及一份排障闭环文档。但这些能力仍然分散，项目侧要做玩家运行时可视化面板时会遇到三个问题：

- 调试面板需要分别知道每个模块的内部查询入口。
- 直接调用 `FLFrameworkLaunch.getModule()` 探测状态会自动创建模块，导致“看一眼状态”反而改变运行态。
- 资源、UI、实体、网络、对象池、内存状态缺少统一快照协议，难以做一屏式指标展示、上传报告或录制问题现场。

本次新增的是诊断数据层，不绑定某个引擎 UI。Cocos、Unity、Godot 或项目自研调试面板都可以消费同一份 `RuntimeDiagnosticsSnapshot`。

如果需要持续 FPS、慢帧统计和移动端日志窗口，应使用 `RuntimeProfilerModule`。它负责持续采样和日志环形缓冲，并可按需聚合本模块的结构化快照，详见 [Runtime Profiler 与移动端日志控制台](runtime-profiler-mobile-console.zh-CN.md)。

## 2. 核心入口

```ts
import { FLFrameworkLaunch, RuntimeDiagnosticsModule } from "fl-framework";

const diagnostics = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
const snapshot = diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

快照包含：

- `framework`：当前框架模块链、模块数量、模块优先级和顺序。
- `memory`：浏览器 `performance.memory` 或 Node `process.memoryUsage()` 能力可用时的内存采样。
- `sections`：默认 provider 输出的资源、UI、实体、网络、对象池等区块。
- `issues`：provider 采集失败时的结构化问题列表，单个 provider 失败不会让整次采集崩溃。

## 3. 无副作用探测

本次新增：

```ts
FLFrameworkLaunch.tryGetModule(SomeModule);
FLFrameworkLaunch.hasModule(SomeModule);
FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot();
```

诊断面板必须优先使用 `tryGetModule()` 或聚合后的 `RuntimeDiagnosticsModule`，不要用 `getModule()` 判断某模块是否存在。`getModule()` 的语义仍然是“不存在就创建并初始化”，适合业务启动流程，不适合状态探测。

## 4. 默认诊断区块

### 4.1 Framework

来源：`FLFrameworkLaunch.dumpModuleDiagnosticsSnapshot()`

用于查看：

- 已创建模块数量
- 模块类名
- 模块优先级
- 当前轮询顺序

### 4.2 Asset

来源：`FLAssetModule.dumpDiagnosticsSnapshot()`

用于查看：

- 资源记录总数、当前记录、历史记录
- 逻辑持有资源数量、空闲资源数量
- Bundle 数量、可卸载状态、阻塞卸载的 bundle
- Scope 数量和每个 scope 持有的资源 key
- 资源依赖关系 `parentAssetKeys`

这部分是定位资源泄漏、派生资源未释放、bundle 卸载被阻塞的主入口。

### 4.3 UI

来源：`UIModule.dumpDiagnosticsSnapshot()`

用于查看：

- UI 分组数量、每个分组的深度和暂停状态
- 已加载 UI、加载中 UI、待加载后关闭 UI
- UI 所属分组、组内深度、同组覆盖状态、跨层 modal 状态、重特效暂停状态
- freeze 后端是否已注入

这部分可直接驱动 Cocos 示例工程里的 UI 调试页，例如左侧模块列表，右侧展示 Page / HUD / Popup / Overlay / Toast 当前状态。

### 4.4 Entity

来源：`EntityModule.dumpDiagnosticsSnapshot()`

用于查看：

- 实体分组数量和实例池配置
- 已加载实体、加载中实体、待加载后隐藏实体
- 实体父子关系、实体状态、所属分组和资源名

这部分适合定位实体未隐藏、父子挂接未解除、实体实例池异常增长。

### 4.5 Network

来源：`NetworkModule.dumpDiagnosticsSnapshot()`

用于查看：

- 通道数量、每个通道状态
- 连接地址、协议、关闭来源、是否连接中
- 发送计数、待发送计数、接收计数
- 心跳间隔、心跳超时、丢失心跳数量
- 待重连队列、重连次数、剩余等待时间、最近错误

这部分适合把网络状态机从日志里抽出来，变成运行时可视化状态卡。

### 4.6 Object Pool

来源：`FLObjectPoolModule.dumpDiagnosticsSnapshot()`

用于查看：

- 对象池数量
- 总对象数、可释放对象数
- 每个对象池类型、容量、过期时间、优先级、是否允许多次生成

这部分和内存采样一起看，可以判断是资源对象、UI/实体实例池还是普通对象池导致增长。

## 5. 玩家可视化建议

运行时调试面板建议按以下层级展示：

- 顶部：FPS、慢帧、日志 error/warn、内存、模块数量、issue 数量、采集时间。
- 左侧：Framework / Asset / UI / Entity / Network / Object Pool 模块导航。
- 右侧：当前模块的 metrics 卡片、明细表格、问题列表和最近日志。
- 资源页：以 `assetGraph.parentAssetKeys` 和 `scopeInfos.assetKeys` 画依赖关系。
- 网络页：按通道展示状态机、重连倒计时、最近错误。
- UI 页：按 Page / HUD / Popup / Overlay / Toast 展示栈和 modal 覆盖关系。

面板刷新频率建议开发期为 `0.5s - 1s` 一次。长时间压测时应开启：

```ts
diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

避免 released history 在调试面板中持续膨胀。

## 6. 当前边界

- 本次提供统一诊断数据层和默认 provider。
- 本次不直接绑定 Cocos UI 预制体，避免把核心框架调试能力写死到单引擎。
- Cocos 示例工程后续可以把 `RuntimeDiagnosticsModule.captureSnapshot()` 接入成玩家可见的 Debug Overlay / Debug Page。
- 内存采样受运行时限制：浏览器若不暴露 `performance.memory`，快照会返回 `supported: false`。

## 7. 验证重点

本次回归重点锁定：

- `tryGetModule()` 不会创建模块。
- `RuntimeDiagnosticsModule` 默认采集不会创建 Asset / UI / Entity / Network / ObjectPool 等业务模块。
- 已创建模块能输出对应诊断 section。
- 单个 provider 抛错会进入 `issues`，不会导致整次采集失败。

## 2026-04-22：默认运行态风险 Issue

默认 RuntimeDiagnostics providers 现在不只返回指标和结构化数据，也会把常见运行态风险写入 `RuntimeDiagnosticsSnapshot.issues`：

- Asset：无逻辑 owner 但仍被引擎 backend retain 的资源、被资源持有关系阻塞卸载的 bundle。
- UI：异步加载完成后需要立即关闭的 UI。
- Entity：异步加载完成后需要立即隐藏的实体、父子实体引用不一致。
- Procedure：流程模块已创建但未初始化、已初始化但未运行、运行中但没有当前流程。
- Network：待重连通道、记录过错误的通道、处于 active 但未连接且未重连的通道。
- ObjectPool：对象数量超过显式容量的对象池。

Cocos 示例的 Debug Overlay “问题”页会显示 issue 的 `details` 摘要，便于在移动端直接定位具体资源 key、bundle、channel、entity 或 pool。