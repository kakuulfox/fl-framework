---
title: API 变更说明 - Runtime Profiler Action Execution 与 Host Adapter
status: active
created: 2026-04-23
---

## 新增公开类型

- `RuntimeProfilerActionExecutionRequest`
- `RuntimeProfilerActionExecutionContext`
- `RuntimeProfilerActionExecutionResult`
- `IRuntimeProfilerHostAdapter`

## 扩展公开类型

`RuntimeProfilerInspectorAction` 新增字段：

- `targetKey?: string`
- `requiresValue?: boolean`
- `description?: string`

## 新增公开方法

- `RuntimeProfilerModule.setHostAdapter(adapter: IRuntimeProfilerHostAdapter | null): void`
- `RuntimeProfilerModule.executeInspectorAction(request: RuntimeProfilerActionExecutionRequest): RuntimeProfilerActionExecutionResult`
- `RuntimeProfilerModule.updateControlValue(key: string, value: RuntimeProfilerControlValue): RuntimeProfilerActionExecutionResult`

## 兼容性

- `setRenderSampler()` / `setMemorySampler()` 继续保留，旧项目无需立即切换。
- 新增字段均为可选，不会破坏现有 inspector panel 的读取逻辑。
- `copyReport` / `clearLogs` / `toggle` / `configure` / `remoteUpload` 现在既能展示为 action，也能直接由核心执行。
