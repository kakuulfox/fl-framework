---
title: API 变更说明 - Runtime Profiler Inspector Visuals
status: active
created: 2026-04-23
---

## 新增公开类型

- `RuntimeProfilerInspectorVisual`
- `RuntimeProfilerInspectorChartPoint`
- `RuntimeProfilerInspectorChartSeries`
- `RuntimeProfilerInspectorGraphNode`
- `RuntimeProfilerInspectorGraphEdge`
- `RuntimeProfilerInspectorAction`

## 扩展公开类型

`RuntimeProfilerInspectorPanel` 新增字段：

- `visuals?: readonly RuntimeProfilerInspectorVisual[]`
- `actions?: readonly RuntimeProfilerInspectorAction[]`
- `filterHints?: readonly string[]`
- `searchHints?: readonly string[]`

## 兼容性

- 所有新增字段都是可选字段，不破坏已有 `entries`/`lines` 消费方。
- 旧 UI 可以继续只读 `lines`；新 UI 可以优先渲染 `visuals`。
- 该协议仍位于 diagnostics 模块，不引入引擎依赖。
