# Runtime Profiler 与移动端日志控制台

> 日期：2026-04-21
> 关联 change：`runtime-profiler-mobile-console`

## 1. 定位

`RuntimeProfilerModule` 是框架级运行时性能与日志聚合模块。它不绑定 Cocos、Unity 或 Godot UI，负责给任意宿主提供一份可视化面板可直接消费的数据：

- FPS、当前帧耗时、平均帧耗时、慢帧数量和慢帧比例。
- 引擎渲染统计，通过适配层提供 Draw Calls、Instances、Triangles、Vertices、Texture/Buffer GPU 内存等指标。
- `FLLogger` 最近日志缓冲，支持移动端直接查看 `debug/info/warn/error/group/groupEnd`。
- 内存摘要，优先读取宿主可暴露的 `performance.memory` 或 Node `process.memoryUsage()`。
- 可选聚合 `RuntimeDiagnosticsModule` 的框架、资源、UI、实体、网络、对象池和问题快照。

它和 `RuntimeDiagnosticsModule` 的关系是：

- `RuntimeDiagnosticsModule`：一次性结构化状态快照，回答“当前框架各模块是什么状态”。
- `RuntimeProfilerModule`：持续采样和日志环形缓冲，回答“运行过程中性能和日志发生了什么”。

## 2. 启用方式

框架启动阶段创建模块即可：

```ts
import { FLFrameworkLaunch, RuntimeProfilerModule } from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
```

Cocos 标准模板在 `bootstrapCocosFramework()` 中默认创建该模块，并由 `CocosFrameworkDriver.update()` 驱动 `FLFrameworkLaunch.update()`，因此帧采样会随框架主循环自动进行。

引擎特有渲染数据通过采样器接入：

```ts
profiler.setRenderSampler({
  captureRenderStats() {
    return {
      supported: true,
      source: "custom-engine",
      drawCalls: 12,
      triangles: 2400,
      vertices: 7200
    };
  }
});
```

Cocos adapter 会在 `bootstrapCocosFramework()` 中默认注册 `CocosRuntimeProfilerRenderSampler`，优先读取 Cocos 内置 `profiler.stats` 的 draws、instances、tricount、textureMemory、bufferMemory 计数器，使口径与 Cocos 自带 Profiler 一致。若项目未开启 Cocos Profiler 导致 `profiler.stats` 尚未生成，则回退读取 `director.root.device` 暴露的 draw calls、instances、triangles 和 `memoryStatus`。

Cocos 内置 Profiler 当前没有公开 vertices 计数；示例会把 vertices 标记为 `triangles * 3` 估算值，并在 notes 中注明来源。

## 3. 采集快照

轻量 HUD 推荐只采集 profiler 自身数据：

```ts
const snapshot = profiler.captureSnapshot({
  logOptions: {
    limit: 20,
    reverse: true
  }
});
```

需要打开完整调试面板时，再聚合结构化诊断：

```ts
const snapshot = profiler.captureSnapshot({
  includeDiagnostics: true,
  diagnosticsOptions: {
    activeAssetsOnly: true,
    includeAssetHistory: false
  },
  logOptions: {
    limit: 40,
    reverse: true
  }
});
```

## 4. 日志缓冲

`FLLogger` 新增日志 sink 能力：

```ts
import { FLLogger, IFLLogSink } from "fl-framework";

const sink: IFLLogSink = {
  log(entry) {
    // entry.text 可直接用于移动端日志窗口展示。
  }
};

FLLogger.addLogSink(sink);
FLLogger.removeLogSink(sink);
```

sink 是旁路分发，不替换业务自定义 logger。项目仍然可以通过 `FLLogger.setLogger()` 接入自己的控制台、文件、远程上报或引擎日志系统。

`RuntimeProfilerModule` 会作为 sink 自动接收日志并使用环形缓冲保存最近记录。默认上限：

- 帧采样：120 条。
- 日志：300 条。
- 慢帧阈值：50 ms。

可按项目需要调整：

```ts
profiler.configure({
  maxFrameSamples: 180,
  maxLogEntries: 500,
  slowFrameThresholdMs: 33
});
```

## 5. Cocos 示例接入

`examples/cocos/cocos-start-template` 已把该能力接入为标准 UI 范例：

- `template-profiler`：首页默认打开的小型 HUD，展示 FPS、Frame、Draw Calls、Triangles、Vertices、内存、GPU 内存和日志摘要。
- `template-debug`：运行诊断详情页，左侧包含“渲染”和“日志”页签，移动端可查看 DC/三角面/顶点/GPU 内存与最近日志、error/warn 摘要。
- 两个界面都通过框架 UI 配置打开，控制器只消费公开的 `RuntimeProfilerModule.captureSnapshot()` 和 `RuntimeDiagnosticsModule.captureSnapshot()`。

这意味着项目可以照着示例替换皮肤或预制体，但不用复制 profiler 采样逻辑。

## 6. 当前边界

第一版提供跨引擎通用闭环，渲染指标按适配层能力逐步补齐：

- CPU、GPU 时间、温度、电量、设备型号等宿主特有数据，应由 Cocos / Unity / Godot adapter 或项目 provider 扩展。
- 顶点数是否为真实值取决于引擎是否公开该计数；Cocos 当前通过三角面估算。
- 远程日志上传、文件落盘和崩溃附件不在本 change 范围内。
- `captureSnapshot({ includeDiagnostics: true })` 会触发结构化诊断采集，HUD 高频刷新时应避免默认开启。

推荐演进方向是：核心模块稳定提供帧、渲染、日志、内存、诊断聚合协议；宿主 adapter 逐步增加 `DeviceProfilerProvider`、`GpuProfilerProvider`、脚本 VM provider 或远程日志上传 provider。

## 7. 2026-04-22：Profiler Counters 扩展

`RuntimeProfilerRenderStats` 现在增加 `counters` 字段，用来承载宿主引擎 profiler 的原始计数器。Cocos adapter 会从 `cc.profiler.stats` 自动导出可读计数器，例如：

- `fps`：Cocos Profiler FPS 计数。
- `frame` / `game` / `logic` / `physics` / `render`：Cocos Profiler 暴露的帧内耗时计数。
- `draws` / `instances` / `tricount`：渲染提交、实例数和三角形计数。
- `textureMemory` / `bufferMemory`：贴图和 buffer 内存计数。

这些计数器会进入 `RuntimeProfilerModule.captureSnapshot().render.counters`，Cocos 示例的运行诊断面板会在“渲染”页展示 `Profiler Counters` 区块。项目侧或 Unity/Godot adapter 可以按同一协议补充 CPU、GPU、Lua/脚本 VM、设备、电量、网络上下行等扩展指标。

## 8. 2026-04-22：HUD Timings 与移动端日志过滤

Cocos 示例的 `template-profiler` HUD 现在会优先使用 `RuntimeProfilerModule.findRenderCounter()` 读取 Cocos Profiler 的 `game` / `logic` / `render` / `physics` 计数器，用于在小卡片里展示帧内耗时拆分；如果当前运行环境没有这些计数器，则自动回退显示 Texture / Buffer 内存摘要。

`template-debug` 的“日志”页增加轻量过滤：重复点击左侧“日志”按钮会在 `Latest`、`Warn+Error`、`Error` 三种模式之间切换。日志详情会显示日志序号、时间、等级和压缩后的正文，`Latest` 模式会优先列出最近 warn/error，再列出最近日志，方便移动端快速定位问题。

## 9. 2026-04-23：Timeline 与资源归因协议

RuntimeProfilerModule 现在新增框架级 Timeline 与资源归因能力，用于把 Profiler 从“指标面板”推进到跨引擎运行诊断内核。

### Timeline

核心模块提供：

- `recordTimelineEvent(input)`：记录 UI、资源、网络、流程、实体、对象池、渲染、内存、日志等事件。
- `getTimelineEvents(options)`：按分类、级别、来源、文本、sequence、limit 查询。
- `clearTimelineEvents()`：清空事件缓冲。
- `RuntimeProfilerSnapshot.timeline` / `timelineSummary`：快照内返回可展示事件和摘要。

`FLLogger.warn/error` 会自动进入 Timeline 的 `log` 分类，移动端面板可以把错误日志和运行事件放在同一条时间线上排查。

### 资源归因

核心模块提供：

- `upsertResourceAttribution(input)`：按稳定 id 写入资源归属、大小、GPU 内存、依赖、owner 和标签。
- `getResourceAttributions(options)`：按资源类型、owner、来源、文本查询。
- `removeResourceAttribution(id)` / `clearResourceAttributions()`：释放归因记录。
- `RuntimeProfilerSnapshot.resources` / `resourceSummary`：快照内返回资源列表、总量、GPU/CPU 内存估算、依赖数量和分组摘要。

这层协议不绑定 Cocos。Cocos、Unity、Godot adapter 或业务模块都可以用同一 API 上报资源和事件；UI 层只消费 Snapshot。

## 10. 2026-04-23：Inspector Visual Protocol 与专业面板交互

`RuntimeProfilerInspectorPanel` 现在不仅包含 `entries` 和 `lines`，还包含 UI 可直接消费的展示协议：

- `visuals`：图表、资源依赖图、日志列表和表格数据。
- `actions`：过滤、搜索、分页、复制报告、清空日志等推荐动作。
- `filterHints` / `searchHints`：移动端无键盘或无 TextInput 时可使用的预设过滤/搜索项。

核心会自动为常用 panel 生成这些数据：

- `performance`：FPS 与 Frame ms 曲线。
- `memory`：Used/JS/GPU/Texture/Buffer 趋势。
- `resources`：owner -> resource -> dependency 资源依赖图，以及资源记录表。
- `logs`：可过滤日志列表。
- `rules` / `timeline`：结构化表格。

Cocos 示例 `template-debug` 已改为优先消费这套协议：左侧是模块导航，右侧有过滤、搜索、上一页、下一页和导出入口；资源页绘制依赖图，性能/内存页绘制曲线，日志页使用脱敏后的 profiler 日志数据。导出入口会输出 `exportInspectorText()` 生成的文本报告，适合移动端复制、上传或玩家反馈附件。

Cocos adapter 继续通过 `CocosRuntimeProfilerRenderSampler` 注册到 `RuntimeProfilerModule`，现在除 Draw Calls、Instances、Triangles、Texture/Buffer memory 外，还会尽量补充 Batch、Node、Material、Shader、CPU/GPU frame 等字段。无法从 Cocos 公开 API 读取的字段保持为空，并通过 notes 说明来源，避免伪造指标。

## 11. 2026-04-23：Control Plane 与持续增长规则

`RuntimeProfilerModule` 现在增加了更接近专业 profiler 的控制面板协议和长期趋势规则，为后续 Godot/Unity 接入复用同一套运行态事实：

### Control Plane

- `captureControlSnapshot()`：返回 `RuntimeProfilerControlSnapshot`。
- 内容包含：`enabled`、`allowInRelease`、`buildType`、`samplingIntervalMs`、`panelRefreshIntervalMs`、`remoteUploadEnabled`、`maxPanelLines`、`maxLogLines`、`captureLogPayloads`、`redactLogText`、redaction pattern 数量和规则阈值摘要。
- `enabled=false` 或 `buildType=release/production` 且未显式 `allowInRelease` 时，核心不再写入帧、日志、timeline 和资源归因；自动 `update()` 采样会按 `samplingIntervalMs` 节流。
- `RuntimeProfilerSnapshot.self` 会记录 profiler 自身开销：快照采集、诊断包生成、诊断包分发耗时，以及被采样间隔或监控策略阻断的写入次数。Inspector 会显示独立的 `Profiler` 面板，便于确认调试工具本身没有成为性能压力源。
- `captureInspectorSnapshot()` 会自动生成 `controls` panel，Cocos/Godot/Unity 调试 UI 不再需要自己拼 monitor 配置。
- `RuntimeProfilerInspectorAction` 现在带 `targetKey`、`requiresValue` 和 `description`，面板可直接识别 toggle / configure / copy / clear 的真实语义。
- `executeInspectorAction(request)` / `updateControlValue(key, value)`：统一动作执行入口，示例 UI、远程调试页和自动化脚本都应走这层，不再直接改内部状态。
- `setHostAdapter(adapter)`：宿主 adapter contract，会统一承接 render sampling、memory sampling 和宿主特有 profiler actions；`setRenderSampler()` / `setMemorySampler()` 继续兼容旧接入。

### 持续增长规则

`RuntimeProfilerTrendSample` 不再只记录内存，还会记录：

- 资源：`resourceCount`、`resourceSizeBytes`、`resourceGpuMemoryBytes`
- 运行态：`activeUiCount`、`activeEntityCount`、`activeObjectPoolCount`
- 问题与日志：`networkIssueCount`、`diagnosticsIssueCount`、`warnLogCount`、`errorLogCount`

新增规则输出趋势证据 `baseline/current/delta/sampleCount/windowMs`：

- `memory.sustained_growth`
- `resources.sustained_count_growth`
- `resources.sustained_cpu_memory_growth`
- `resources.sustained_gpu_memory_growth`
- `ui.sustained_active_growth`
- `entity.sustained_active_growth`
- `object_pool.sustained_active_growth`

这类规则用于发现“持续涨、不回落”的泄漏信号，而不是只看单次跳变。单次增长规则仍然保留，适合发现一次性暴涨。
## 12. 2026-04-24：Diagnostic Bundle 现场包协议

`RuntimeProfilerModule` 现在提供跨引擎诊断包能力，用于玩家反馈、QA 附件、远程上报和自动化压测留档：

- `captureEnvironmentInfo()`：读取宿主 adapter 提供的 engine、engineVersion、runtime、platform、os、renderer、vendor、gfxAPI、userAgent、buildType 和自定义 metadata。
- `createDiagnosticBundle(options)`：一次性生成 `RuntimeProfilerDiagnosticBundle`，包含 `controls`、`inspector`、`self`、`report`、环境信息、tags、metadata 和文本摘要；默认 `exportMode: "safe"` 会脱敏 URL、路径、userAgent、ownerName、token、secret、resource key 和高风险 payload。
- `exportDiagnosticBundleJson(options)`：直接导出可上传或落盘的 JSON 字符串。
- `copyBundle` action：通过 `executeInspectorAction({ actionId: "overview.copyBundle" })` 可导出完整 JSON bundle，和现有 `copyReport` 文本报告并存。

诊断包协议版本固定为 `fl.profiler.bundle.v1`。业务侧可以传入 `bundleId`、`sessionId`、`buildId`、`runtimeId`、`tags` 和 `metadata`，但不要放明文账号、token、手机号等隐私信息。日志仍沿用 profiler 的脱敏策略，默认不保留原始 `message/optionalParams`。内部 QA 如需完整资源 key 或业务 metadata，可显式传 `exportMode: "full"`，不要把 full 包直接进入玩家反馈或公网远程上报。

Cocos adapter 已通过 `CocosRuntimeProfilerRenderSampler.captureEnvironmentInfo()` 接入基础环境采样；Godot/Unity adapter 后续应实现同一 `IRuntimeProfilerHostAdapter.captureEnvironmentInfo()` 合约，而不是在各自 UI 中拼私有字段。

## 13. 2026-04-24：Diagnostic Bundle Sink 与分发管道

`RuntimeProfilerModule` 在诊断包生成能力之上新增了框架级分发出口，避免 Cocos/Godot/Unity 示例 UI 各自硬编码上传、落盘或玩家反馈逻辑。

核心 API：

```ts
import { FLFrameworkLaunch, RuntimeProfilerModule } from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);

profiler.addDiagnosticBundleSink({
  id: "qa-upload",
  kind: "remote",
  dispatchDiagnosticBundle(bundle) {
    // 建议在这里入队或交给业务网络层；核心保持同步、跨引擎、无传输依赖。
    queueUpload(bundle);
    return {
      sinkId: "qa-upload",
      kind: "remote",
      handled: true,
      success: true,
      message: "queued",
      url: "https://qa.example.com/profiler"
    };
  }
});

const summary = profiler.dispatchDiagnosticBundle({
  bundleId: "player-feedback-001",
  includeDiagnostics: true,
  sinkIds: ["qa-upload"],
  tags: ["mobile", "feedback"]
});
```

新增能力：

- `addDiagnosticBundleSink(sink)`：注册内存、文件、远程或自定义 sink。
- `removeDiagnosticBundleSink(id)` / `clearDiagnosticBundleSinks()` / `getDiagnosticBundleSinkIds()`：管理分发目标。
- `dispatchDiagnosticBundle(options)`：生成一次 `RuntimeProfilerDiagnosticBundle` 并分发到指定 sink；未传 `sinkIds` 时分发到全部启用 sink；默认分发 safe 包。
- `RuntimeProfilerDiagnosticBundleDispatchSummary`：返回 bundle、每个 sink 的结果、成功/失败/接管数量和可复制文本摘要。
- `dispatchBundle` action：`executeInspectorAction({ actionId: "overview.dispatchBundle" })` 可让运行时 UI、远程面板或自动化脚本走同一条框架 action 管道。

设计边界：

- 核心模块不内置 HTTP、文件系统、压缩、鉴权或重试，避免把引擎和业务后台耦合进框架内核。
- 远程上传如果是异步流程，sink 应同步返回 `queued` 或业务自定义结果，并在 sink 内部处理队列、重试和错误上报。
- `remoteUploadEnabled` 是运行策略开关；核心分发和 `dispatchBundle` action 都会检查它，避免未授权的远程、文件或内存 sink 管道被误触发。
- Cocos/Godot adapter 后续只需要提供 host metrics、环境信息和可选 sink，不需要改核心诊断包协议。

## 14. 2026-04-24：默认 Diagnostic Bundle Sink 套件

框架现在提供开箱即用的默认诊断包 sink，解决“能生成 bundle，但每个项目都要自己写留档/上传管道”的问题。

```ts
import {
  FLFrameworkLaunch,
  RuntimeProfilerModule,
  registerRuntimeProfilerDefaultDiagnosticBundleSinks
} from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
const sinks = registerRuntimeProfilerDefaultDiagnosticBundleSinks(profiler, {
  memory: { maxBundles: 8 },
  file: { filenamePrefix: "my-game-profiler" },
  remoteQueue: {
    endpoint: "app://qa-feedback",
    maxQueueSize: 20,
    metadata: { channel: "qa" }
  }
});

profiler.configureMonitor({ remoteUploadEnabled: true });
profiler.executeInspectorAction({
  actionId: "controls.dispatchBundle",
  dispatchOptions: {
    bundleId: "player-feedback-001",
    includeDiagnostics: true
  }
});

const latestFile = sinks.file?.getLatestPayload();
const uploadItem = sinks.remoteQueue?.dequeue();
```

默认 sink：

- `RuntimeProfilerMemoryDiagnosticBundleSink`：保留最近 N 个 `RuntimeProfilerDiagnosticBundle`，适合调试面板详情、QA 临时回看、自动化断言。
- `RuntimeProfilerFileDiagnosticBundleSink`：生成文件载荷，包括 `filename`、`mimeType`、`text`、`sizeBytes`、`createdAt`；浏览器下载、原生保存、Godot/Cocos 文件系统由 adapter 或业务层消费该 payload。
- `RuntimeProfilerRemoteQueuedDiagnosticBundleSink`：把 bundle JSON 入队，返回 `endpoint`、队列序号和字节数；真实 HTTP、鉴权、重试、离线缓存由业务网络层 dequeue 后处理。
- `createRuntimeProfilerDefaultDiagnosticBundleSinks()`：只创建套件，不注册。
- `registerRuntimeProfilerDefaultDiagnosticBundleSinks()`：创建并注册到 `RuntimeProfilerModule`，适合项目启动流程一行接入。

边界仍然保持清晰：核心不直接写文件、不直接发 HTTP、不绑定浏览器下载 API。这样 Cocos、Godot、Unity 和后续原生平台都能使用同一套 profiler bundle 协议，只在各自 adapter 或业务项目里完成平台侧 I/O。
## 15. 2026-04-24：Inspector View Model

Runtime Profiler 现在提供跨引擎 Inspector 视图模型层，用于把 `RuntimeProfilerInspectorSnapshot` 转成 UI 可以直接绘制的页面状态。Cocos、Godot、Unity 或商业项目内置 profiler 不需要重复实现详情文本过滤、搜索、换行和分页。

```ts
import {
  FLFrameworkLaunch,
  RuntimeProfilerModule,
  createRuntimeProfilerInspectorView
} from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
const inspector = profiler.captureInspectorSnapshot({
  includeDiagnostics: true,
  maxPanelLines: 120,
  logOptions: { limit: 80, reverse: true }
});

const view = createRuntimeProfilerInspectorView(inspector, {
  panelId: "logs",
  filter: "warning",
  searchText: "network",
  pageIndex: 0,
  pageSize: 18,
  wrapColumn: 64
});

renderTabs(view.tabs);
renderLines(view.page.lines);
renderGraphs(view.visuals);
renderActions(view.actions);
copyToClipboard(view.copyText);
```

也可以直接使用模块便捷入口：

```ts
const view = profiler.captureInspectorView({
  panelId: "resources",
  pageSize: 20,
  wrapColumn: 72,
  includeDiagnostics: true
});
```

核心字段：
- `tabs`：所有 panel 的导航状态，包含 severity、alert/issue 数量、entry/line/visual/action 数量。
- `selectedPanel` / `entries` / `visuals` / `actions`：当前 panel 的结构化展示数据。
- `page`：过滤、搜索、换行后的分页结果，包含 pageIndex、pageCount、hiddenBefore、hiddenAfter、hint 和 lines。
- `filterHints` / `searchHints`：UI 可直接做按钮、输入联想或移动端快捷筛选。
- `copyText`：当前 panel 的可复制文本，适合移动端日志窗口、玩家反馈、QA 粘贴和远程上报预览。

设计边界：view model 只负责跨引擎展示协议，不持有 Cocos/Godot 节点，不做真实剪贴板、下载、上传或窗口布局。引擎示例只负责把同一份 view model 画出来。
