# API 变更说明

## 新增公开类型

- `FLLogLevel`
- `FLLogEntry`
- `IFLLogSink`
- `RuntimeProfilerModule`
- `RuntimeProfilerOptions`
- `RuntimeProfilerSnapshot`
- `RuntimeProfilerFrameStats`
- `RuntimeProfilerLogSummary`
- `RuntimeProfilerLogQueryOptions`
- `RuntimeProfilerCaptureOptions`
- `RuntimeProfilerCounterMap`

## 新增公开方法

`FLLogger`：

- `addLogSink(sink: IFLLogSink): boolean`
- `removeLogSink(sink: IFLLogSink): boolean`
- `clearLogSinks(): void`
- `getLogSinkCount(): number`

`RuntimeProfilerModule`：

- `configure(options: RuntimeProfilerOptions): void`
- `captureSnapshot(options?: RuntimeProfilerCaptureOptions): RuntimeProfilerSnapshot`
- `getRecentLogs(options?: RuntimeProfilerLogQueryOptions): FLLogEntry[]`
- `clearLogs(): void`
- `recordFrame(deltaSeconds: number): void`
- `findRenderCounter(source: RuntimeProfilerSnapshot | RuntimeProfilerRenderStats, name: string): RuntimeProfilerCounter | null`

## 兼容性

- 原有 `FLLogger.debug/info/warn/error/group/groupEnd` 和 `setLogger()` 不变。
- 原有 `RuntimeDiagnosticsModule` API 不变。
- 新 API 为增量公开能力，不要求现有项目修改调用代码。

## 2026-04-22 追加

新增公共类型与字段：
- `RuntimeProfilerCounter`
- `RuntimeProfilerRenderStats.counters?: readonly RuntimeProfilerCounter[]`
- `RuntimeProfilerCounterMap`
- `RuntimeProfilerRenderStats.counterMap?: RuntimeProfilerCounterMap`

Cocos adapter 的 `CocosRuntimeProfilerRenderSampler` 会把 `cc.profiler.stats` 中可读取的计数器导出到 `counters`，用于 EasyPerformanceMonitor 风格的多维性能面板。
`counterMap` 提供按稳定名称读取的索引；`RuntimeProfilerModule.findRenderCounter()` 封装了从快照或 render 区块查询计数器的通用逻辑。
