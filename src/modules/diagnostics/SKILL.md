---
name: diagnostics
title: "运行时诊断模块"
tags: ["src", "diagnostics", "runtime", "debug", "profiler", "inspector"]
---

# 运行时诊断模块

> 真实源码目录：`src/diagnostics`

## 职责

- 提供 `RuntimeDiagnosticsModule`，聚合框架模块链、资源、UI、Entity、Network、ObjectPool 和内存状态。
- 提供 `RuntimeProfilerModule`，聚合帧采样、渲染统计、内存采样、日志环形缓冲、Timeline、资源归因和健康报告。
- 提供 `RuntimeProfilerInspectorSnapshot`，把 profiler 与 diagnostics 的原始快照整理成跨引擎 UI 可直接渲染的 panel 数据。
- 提供 `RuntimeProfilerControlSnapshot`，把 profiler monitor 开关、采样策略、脱敏配置和规则阈值整理成跨引擎控制面板协议。
- 提供 `IRuntimeDiagnosticsProvider` 扩展点，允许项目或适配器追加自定义运行态指标。
- 保证默认 provider 使用 `FLFrameworkLaunch.tryGetModule()` 探测状态，不因诊断采集创建业务模块。
- 将 provider 采集异常转为 `RuntimeDiagnosticsIssue`，避免调试面板因单个区块失败而不可用。

## 关键文件

- `src/diagnostics/runtime-diagnostics-module.ts`
- `src/diagnostics/runtime-diagnostics-default-providers.ts`
- `src/diagnostics/runtime-diagnostics-types.ts`
- `src/diagnostics/runtime-memory-sampler.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `src/diagnostics/runtime-profiler-types.ts`

## 使用入口

基础诊断快照：

```ts
import { FLFrameworkLaunch, RuntimeDiagnosticsModule } from "fl-framework";

const diagnostics = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
const snapshot = diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

轻量 profiler 快照：

```ts
import { FLFrameworkLaunch, RuntimeProfilerModule } from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
const snapshot = profiler.captureSnapshot({
  logOptions: {
    limit: 40,
    reverse: true
  }
});
```

跨引擎 Inspector 面板：

```ts
import { FLFrameworkLaunch, RuntimeProfilerModule } from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
const inspector = profiler.captureInspectorSnapshot({
  title: "Runtime Inspector",
  maxPanelLines: 48,
  maxResourceLines: 20,
  maxTimelineLines: 20,
  maxLogLines: 30,
  includeDiagnostics: true
});

for (const panel of inspector.panels) {
  renderPanel(panel.title, panel.summary, panel.entries, panel.lines);
}
```

移动端文本报告：

```ts
const text = profiler.exportInspectorText({
  title: "Runtime Inspector",
  maxPanelLines: 32,
  logOptions: { limit: 40, reverse: true }
});
```

## Runtime Profiler Inspector

`RuntimeProfilerModule.captureInspectorSnapshot()` 是后续 Cocos、Godot、Unity 调试 UI 的首选数据入口。它返回统一的 `RuntimeProfilerInspectorSnapshot`：

- `overview`：采样序号、运行时长、FPS、Frame、日志、健康状态。
- `incidents`：把规则命中、health alert 和 diagnostics issue 归并为“问题归因”，提供证据链、建议动作和推荐跳转面板。
- `controls`：monitor 总开关、release 策略、采样/刷新间隔、日志采集/脱敏配置和规则阈值摘要。
- `rules`：内置规则检测结果，覆盖 FPS、慢帧、日志、资源、内存增长、UI、Entity、Network、ObjectPool 和 diagnostics issue。
- `performance`：FPS 区间、慢帧、Draw Call、Triangle、Vertex、GPU/Texture/Buffer 指标。
- `memory`：JS/Node 内存、adapter 内存采样、GPU/Texture/Buffer/Audio/Native/Managed 等可选指标。
- `resources`：资源归因、owner、依赖、估算内存和 GPU 内存。
- `timeline`：框架、UI、资源、网络、流程、实体、对象池等运行事件。
- `logs`：移动端可查看的日志缓冲摘要和日志行。
- `issues`：profiler health 与 diagnostics issues 聚合后的问题面板。
- diagnostics provider panels：`framework`、`asset`、`ui`、`procedure`、`entity`、`network`、`objectPool` 等模块区块会自动映射为同构 panel。

UI 层不要再解析各模块内部快照结构；应优先消费 `RuntimeProfilerInspectorPanel` 的 `entries`、`lines`、`visuals`、`actions`、`filterHints` 和 `searchHints`。这样 Cocos 示例、未来 Godot 示例和商业项目内置 profiler 可以共用同一套数据协议。

`visuals` 是跨引擎 Inspector 的产品化展示协议：

- `sparkline` / `barChart`：FPS、Frame ms、总已用内存、JS/进程内存、Texture、Buffer 等趋势；GPU 总量通常由 Texture + Buffer 汇总。
- `resourceGraph`：owner -> resource -> dependency 的资源依赖图，节点带 CPU/GPU 内存和 severity。
- `logList`：移动端日志列表，配合 `filterHints` / `searchHints` 做过滤与搜索。
- `table`：规则、Timeline、资源记录等结构化表格。
- `legend`：每个可视化都可以声明颜色、显示名和说明；UI 必须优先展示该字段，避免把日志表格、规则表格误画成无意义曲线。
- `description`：每个可视化都应声明用途说明，窄屏 UI 可直接展示给玩家/QA，避免资源图、内存分解图等信息被误读。

核心只输出这些可视化数据和展示意图，不绑定 Cocos/Godot/Unity UI 控件；各引擎示例负责把同一协议渲染成自己的面板。

## Monitor 配置与规则检测

`RuntimeProfilerModule.configureMonitor()` 是跨引擎 profiler 策略入口，业务项目可以在启动配置或 GM 工具中调整：

- `enabled`：总开关；关闭后仍可返回 `monitor.disabled` 规则结果，便于 UI 显示真实状态。
- `allowInRelease` / `buildType`：release 构建保护；`buildType=release/production` 且未显式允许时，核心停止写入帧、日志、timeline 和资源归因。
- `samplingIntervalMs` / `panelRefreshIntervalMs`：采样和面板刷新建议值；`update()` 自动采样会按采样间隔节流。
- `remoteUploadEnabled`：诊断包分发开关；核心不会在关闭时触发 sink 分发。
- `RuntimeProfilerSnapshot.self`：profiler 自身开销与策略阻断统计，覆盖快照采集、诊断包生成、分发耗时、采样节流和被策略跳过的写入次数。
- `maxPanelLines` / `maxLogLines`：移动端面板安全上限，避免 profiler UI 自身造成卡顿。
- `captureLogPayloads`：默认 `false`，不保留日志原始 `message` 和 `optionalParams`，只保留文本。
- `redactLogText` / `logRedactionPatterns`：默认开启日志文本脱敏，覆盖 token、password、secret、authorization、cookie、Bearer 和邮箱等常见敏感片段。
- `rules`：内置阈值，覆盖日志数量、资源数量、资源 CPU/GPU 内存、资源增长、UI/Entity/ObjectPool 数量与增长、网络问题和诊断问题。
- `captureControlSnapshot()`：运行时读取控制面板快照的统一入口，适合 Cocos/Godot/Unity 调试 UI 或远程诊断客户端。
- `RuntimeProfilerInspectorAction` 现在带 `targetKey` / `requiresValue` / `description`，UI 层可直接消费动作元数据，不再自己猜按钮语义。
- `executeInspectorAction(request)` / `updateControlValue(key, value)`：统一动作执行入口，适合跨引擎调试面板、GM 工具和自动化脚本直接调用。
- Cocos 示例 `template-debug` 已把 `controls` panel 做成产品化可编辑面板：支持 category 切换、Find 搜索提示、All/Writable 过滤、Fine/Coarse 数值步进、Off/On 和 Reset；示例层只消费 `captureControlSnapshot()` / `updateControlValue()`，不重复解释控制项语义。

规则检测在 `captureInspectorSnapshot()` 内同步执行，不创建业务模块，不依赖引擎 UI。当前同时提供两类增长规则：

- 单次增长：基于相邻 Inspector 采样，用于发现瞬时暴涨。
- 持续增长：基于 trend window 首尾差值，输出 baseline/current/delta/sampleCount/windowMs，用于发现更可信的泄漏趋势。

## Timeline 与资源归因

`RuntimeProfilerModule` 作为 diagnostics 下的跨引擎运行诊断内核，除 FPS、渲染、内存和日志外，还维护两类通用数据：

- Timeline：通过 `recordTimelineEvent()` 记录框架、UI、资源、网络、流程、实体、对象池、渲染、内存、日志和自定义事件。
- Resource Attribution：通过 `upsertResourceAttribution()` 记录资源 id、kind、key、owner、内存估算、GPU 内存估算、依赖和标签。

引擎 adapter 不应直接把可视化 UI 当成数据源；应把运行事件和资源归因写入 `RuntimeProfilerModule`，再由 Cocos/Unity/Godot 的调试面板统一消费 `captureSnapshot()` 或 `captureInspectorSnapshot()`。

## MemorySampler 与宿主指标

- `RuntimeProfilerModule.setHostAdapter()` 是新的跨引擎宿主 profiler 合约入口，adapter 可一次性注册 render sampling、memory sampling 和宿主特有 action 扩展。
- `RuntimeProfilerModule.setMemorySampler()` / `setRenderSampler()` 仍保留兼容；旧项目可继续单独接线，后续新 adapter 优先使用 `setHostAdapter()`。
- `RuntimeProfilerSnapshot.memory` 会聚合默认 JS/Node 内存、render sampler 的 GPU/Texture/Buffer 指标和 adapter memory sampler 指标，UI 不应重复向引擎查询同类数据。
- 浏览器环境的 JS heap 来自 `performance.memory`；Node 环境来自 `process.memoryUsage()`；Cocos/Godot 原生和 Web 平台的总内存、贴图内存、buffer 内存需要由 adapter sampler 补齐。
- Cocos adapter 可从引擎 `profiler`/`director.root.device`/asset cache 可见字段采样 DC、Tri、Vtx、Batch、Node、Material、Shader、CPU/GPU frame、GPU、Texture、Buffer、renderer、vendor、gfxAPI 等指标；取不到时应明确返回 unsupported 或 notes，而不是伪造数据。

## 使用建议

- 调试面板不要用 `getModule()` 判断模块是否存在，应使用 `tryGetModule()` 或 diagnostics 默认 provider。
- 高频 HUD 默认使用 `RuntimeProfilerModule.captureSnapshot()` 或 `captureInspectorSnapshot({ includeDiagnostics: false })` 的轻量数据。
- 详情面板、日志窗口、玩家反馈和远程上报使用 `captureInspectorSnapshot({ includeDiagnostics: true })` 或 `exportInspectorText()`。
- 长时间运行或压测面板建议关闭资源 released history 展示，避免 UI 本身成为性能压力源。
- CPU、GPU、显存、设备信息等宿主特有指标应通过 adapter、memory sampler、render sampler 或自定义 diagnostics provider 扩展，不写入核心模块的引擎假设。
## Diagnostic Bundle 现场包

- `RuntimeProfilerModule.captureEnvironmentInfo()` 读取 host adapter 的宿主环境信息，字段覆盖 engine、runtime、platform、os、renderer、vendor、gfxAPI、userAgent、buildType 和项目 metadata。
- `RuntimeProfilerModule.createDiagnosticBundle()` 生成跨引擎 `RuntimeProfilerDiagnosticBundle`，包含 controls、inspector、self、report、environment、tags、metadata 和文本摘要；默认 `exportMode: "safe"`，会脱敏 URL、路径、userAgent、ownerName、token、secret、resource key 和高风险 payload。
- `RuntimeProfilerModule.exportDiagnosticBundleJson()` 返回可复制、上传或落盘的 JSON 字符串，适合移动端玩家反馈、QA 附件和自动化压测留档。
- `RuntimeProfilerInspectorActionKind` 支持 `copyBundle`，`executeInspectorAction({ actionId: "overview.copyBundle" })` 可直接返回 JSON 文本和 bundle 对象。
- 新 adapter 优先实现 `IRuntimeProfilerHostAdapter.captureEnvironmentInfo()`，Cocos/Godot/Unity UI 不应各自拼环境字段。

## Diagnostic Bundle Sink / Dispatch

`RuntimeProfilerModule` 提供框架级诊断包分发管道：

- `addDiagnosticBundleSink()` 注册内存、文件、远程或自定义 sink。
- `removeDiagnosticBundleSink()` / `clearDiagnosticBundleSinks()` / `getDiagnosticBundleSinkIds()` 管理 sink 生命周期。
- `dispatchDiagnosticBundle()` 生成一次 safe `RuntimeProfilerDiagnosticBundle` 并在 `remoteUploadEnabled=true` 时分发到指定或全部启用 sink。
- `RuntimeProfilerDiagnosticBundleDispatchSummary` 统一返回 bundle、每个 sink 的分发结果、成功/失败/接管数量和文本摘要。
- `dispatchBundle` inspector action 允许 Cocos/Godot/Unity 调试 UI 通过 `executeInspectorAction()` 触发分发，不直接依赖 HTTP、文件系统或平台 API。

约定：核心保持同步、跨引擎、无传输依赖；真实远程上传、落盘、压缩、重试、玩家反馈表单由业务 sink 或 adapter sink 承接。

## Default Diagnostic Bundle Sinks

`RuntimeProfilerModule` 的诊断包分发协议已有默认 sink 套件：

- `RuntimeProfilerMemoryDiagnosticBundleSink`：保留最近 N 个诊断包，提供 `getBundles()`、`getLatestBundle()`、`getBundle()`、`clearBundles()`。
- `RuntimeProfilerFileDiagnosticBundleSink`：生成 JSON 文件载荷，提供建议文件名、MIME、文本和字节数；不直接依赖文件系统。
- `RuntimeProfilerRemoteQueuedDiagnosticBundleSink`：生成远程上传队列项，提供 `peekQueue()`、`dequeue()`、`removeQueuedItem()`、`clearQueue()`；真实 HTTP/鉴权/重试由业务层处理。
- `createRuntimeProfilerDefaultDiagnosticBundleSinks()`：仅创建默认 sink 套件。
- `registerRuntimeProfilerDefaultDiagnosticBundleSinks()`：创建并注册到 `RuntimeProfilerModule`。

使用约束：默认 sink 是跨引擎工具箱，不应在核心里直接写 Cocos/Godot/浏览器专属 I/O。示例 UI 或商业项目可以消费 file payload 和 remote queue，将其接入移动端复制、文件保存、玩家反馈或后台上传。
## Inspector View Model

`RuntimeProfilerInspectorSnapshot` 是原始 inspector 数据协议；运行时 UI 推荐进一步消费 `createRuntimeProfilerInspectorView()` 或 `RuntimeProfilerModule.captureInspectorView()`：

- `tabs` 提供跨引擎导航模型，避免 Cocos/Godot/Unity 各自遍历 panels 后再猜选中态和计数。
- `page` 提供过滤、搜索、换行和分页后的详情行，移动端面板只需要渲染 `page.lines`。
- `filter` 支持 `all` / `warning` / `error`；`searchText` 做大小写不敏感搜索；`wrapColumn` 用字符宽度近似处理窄屏换行。
- `copyText` 是当前 panel 的可复制文本，供日志窗口、玩家反馈、QA 粘贴和 diagnostic bundle 预览使用。
- `entries`、`visuals`、`actions`、`filterHints`、`searchHints` 直接透传 panel 结构化数据，UI 层不应解析 diagnostics 内部快照。

边界：view model 不绑定任何引擎 UI 控件，不执行剪贴板、下载、上传或远程 I/O；这些由 Cocos/Godot adapter、业务 UI 或 diagnostic bundle sink 完成。
