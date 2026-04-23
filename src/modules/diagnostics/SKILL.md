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

- `sparkline` / `barChart`：FPS、Frame ms、JS/进程内存、GPU、Texture、Buffer 等趋势。
- `resourceGraph`：owner -> resource -> dependency 的资源依赖图，节点带 CPU/GPU 内存和 severity。
- `logList`：移动端日志列表，配合 `filterHints` / `searchHints` 做过滤与搜索。
- `table`：规则、Timeline、资源记录等结构化表格。

核心只输出这些可视化数据和展示意图，不绑定 Cocos/Godot/Unity UI 控件；各引擎示例负责把同一协议渲染成自己的面板。

## Monitor 配置与规则检测

`RuntimeProfilerModule.configureMonitor()` 是跨引擎 profiler 策略入口，业务项目可以在启动配置或 GM 工具中调整：

- `enabled`：总开关；关闭后仍可返回 `monitor.disabled` 规则结果，便于 UI 显示真实状态。
- `allowInRelease`：release 构建是否允许 profiler，由 adapter 或业务启动流程读取并决定是否打开 UI。
- `samplingIntervalMs` / `panelRefreshIntervalMs`：采样和面板刷新建议值；核心层不绑定引擎定时器。
- `remoteUploadEnabled`：远程上报开关；核心层只提供文本和结构化快照，不主动上传。
- `maxPanelLines` / `maxLogLines`：移动端面板安全上限，避免 profiler UI 自身造成卡顿。
- `captureLogPayloads`：默认 `false`，不保留日志原始 `message` 和 `optionalParams`，只保留文本。
- `redactLogText` / `logRedactionPatterns`：默认开启日志文本脱敏，覆盖 token、password、secret、authorization、cookie、Bearer 和邮箱等常见敏感片段。
- `rules`：内置阈值，覆盖日志数量、资源数量、资源 CPU/GPU 内存、资源增长、UI/Entity/ObjectPool 数量与增长、网络问题和诊断问题。

规则检测在 `captureInspectorSnapshot()` 内同步执行，不创建业务模块，不依赖引擎 UI。增长类规则基于相邻 Inspector 采样对比，用于发现资源泄漏、UI 泄漏、Entity 暴涨和对象池异常增长的早期信号；更长周期的泄漏判定应由业务或 adapter 将采样上传到外部分析系统。

## Timeline 与资源归因

`RuntimeProfilerModule` 作为 diagnostics 下的跨引擎运行诊断内核，除 FPS、渲染、内存和日志外，还维护两类通用数据：

- Timeline：通过 `recordTimelineEvent()` 记录框架、UI、资源、网络、流程、实体、对象池、渲染、内存、日志和自定义事件。
- Resource Attribution：通过 `upsertResourceAttribution()` 记录资源 id、kind、key、owner、内存估算、GPU 内存估算、依赖和标签。

引擎 adapter 不应直接把可视化 UI 当成数据源；应把运行事件和资源归因写入 `RuntimeProfilerModule`，再由 Cocos/Unity/Godot 的调试面板统一消费 `captureSnapshot()` 或 `captureInspectorSnapshot()`。

## MemorySampler 与宿主指标

- `RuntimeProfilerModule.setMemorySampler()` 是跨引擎内存指标入口，Cocos、Unity、Godot adapter 应通过它补充 total/used/free、native/managed、GPU、texture、buffer、audio 等指标。
- `RuntimeProfilerSnapshot.memory` 会聚合默认 JS/Node 内存、render sampler 的 GPU/Texture/Buffer 指标和 adapter memory sampler 指标，UI 不应重复向引擎查询同类数据。
- 浏览器环境的 JS heap 来自 `performance.memory`；Node 环境来自 `process.memoryUsage()`；Cocos/Godot 原生和 Web 平台的总内存、贴图内存、buffer 内存需要由 adapter sampler 补齐。
- Cocos adapter 可从引擎 `profiler`/`director.root.device`/asset cache 可见字段采样 DC、Tri、Vtx、Batch、Node、Material、Shader、CPU/GPU frame、GPU、Texture、Buffer、renderer、vendor、gfxAPI 等指标；取不到时应明确返回 unsupported 或 notes，而不是伪造数据。

## 使用建议

- 调试面板不要用 `getModule()` 判断模块是否存在，应使用 `tryGetModule()` 或 diagnostics 默认 provider。
- 高频 HUD 默认使用 `RuntimeProfilerModule.captureSnapshot()` 或 `captureInspectorSnapshot({ includeDiagnostics: false })` 的轻量数据。
- 详情面板、日志窗口、玩家反馈和远程上报使用 `captureInspectorSnapshot({ includeDiagnostics: true })` 或 `exportInspectorText()`。
- 长时间运行或压测面板建议关闭资源 released history 展示，避免 UI 本身成为性能压力源。
- CPU、GPU、显存、设备信息等宿主特有指标应通过 adapter、memory sampler、render sampler 或自定义 diagnostics provider 扩展，不写入核心模块的引擎假设。
