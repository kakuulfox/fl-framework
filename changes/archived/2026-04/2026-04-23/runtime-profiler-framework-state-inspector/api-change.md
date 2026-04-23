---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
---

## API 变更

### 新增类型

- `RuntimeProfilerInspectorEntry`
- `RuntimeProfilerInspectorPanel`
- `RuntimeProfilerInspectorOptions`
- `RuntimeProfilerInspectorSnapshot`

### 新增方法

- `RuntimeProfilerModule.captureInspectorSnapshot(options?: RuntimeProfilerInspectorOptions): RuntimeProfilerInspectorSnapshot`
- `RuntimeProfilerModule.exportInspectorText(options?: RuntimeProfilerInspectorOptions): string`

## 兼容性

- 不修改现有 `captureSnapshot()` 返回结构。
- 不修改 `createReport()` / `exportReportText()` 行为。
- Inspector API 是新增能力，旧调用方不受影响。