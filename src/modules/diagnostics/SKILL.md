---
name: diagnostics
title: "运行时诊断模块"
tags: ["src", "diagnostics", "runtime", "debug"]
---

# 运行时诊断模块

> 真实源码目录：`src/diagnostics`

## 职责

- 提供 `RuntimeDiagnosticsModule`，聚合框架模块链、资源、UI、Entity、Network、ObjectPool 和内存状态。
- 提供 `RuntimeProfilerModule`，聚合帧采样、慢帧统计、日志环形缓冲、内存摘要和可选诊断快照。
- 提供 `IRuntimeDiagnosticsProvider` 扩展点，允许项目或适配器追加自定义指标。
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

```ts
import { FLFrameworkLaunch, RuntimeDiagnosticsModule } from "fl-framework";

const diagnostics = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
const snapshot = diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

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

## 注意事项

- 调试面板不要用 `getModule()` 判断模块是否存在，应使用 `tryGetModule()` 或诊断模块默认 provider。
- Cocos / Unity / Godot 的可视化面板应消费 `RuntimeDiagnosticsSnapshot`，不要直接依赖各模块内部字段。
- 长时间运行或压测面板建议关闭资源 released history 展示。
- 高频 HUD 默认使用 `RuntimeProfilerModule.captureSnapshot()` 的轻量数据；只有打开详情页或上报问题现场时再设置 `includeDiagnostics: true`。
- CPU、GPU、显存、设备信息等宿主特有指标应通过 adapter 或自定义 provider 扩展，不写入核心模块假设。

## Runtime Profiler Timeline 与资源归因

`RuntimeProfilerModule` 作为 diagnostics 下的跨引擎运行诊断内核，除 FPS、渲染、内存和日志外，还维护两类通用数据：

- Timeline：通过 `recordTimelineEvent()` 记录框架、UI、资源、网络、流程、实体、对象池、渲染、内存、日志和自定义事件。
- Resource Attribution：通过 `upsertResourceAttribution()` 记录资源 id、kind、key、owner、内存估算、GPU 内存估算、依赖和标签。

引擎 adapter 不应直接把可视化 UI 当成数据源；应把运行事件和资源归因写入 RuntimeProfilerModule，再由 Cocos/Unity/Godot 的调试面板统一消费 `captureSnapshot()`。

## Runtime Profiler 自动埋点消费

- `RuntimeProfilerModule` 是框架运行态可视化的聚合端，负责消费 base trace registry 写入的 timeline 与资源归因。
- 高频 HUD 只读取轻量快照；详情面板可读取 timeline、资源归因、日志、内存、渲染和各模块诊断区块。
- 引擎 adapter 应只补充宿主可采样指标（例如 DC、Tri、Vtx、GPU/Texture/Buffer 内存、设备信息），不要把 UI 面板状态当作 profiler 数据源。

## Runtime Profiler MemorySampler 与报告导出

- `RuntimeProfilerModule.setMemorySampler()` 是跨引擎内存指标入口，Cocos、Unity、Godot adapter 应通过它补充 total/used/free、native/managed、GPU、texture、buffer、audio 等指标。
- `RuntimeProfilerSnapshot.memory` 会聚合默认 JS/Node 内存、render sampler 的 GPU/Texture/Buffer 指标和 adapter memory sampler 指标，UI 不应重复向引擎查询同类数据。
- `createReport()` 和 `exportReportText()` 提供移动端排障用的统一诊断报告，业务项目可复制、上传或落盘，不需要每个示例 UI 私自拼接日志包。