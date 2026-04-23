---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
---

# API Change

## RuntimeProfilerOptions / RuntimeProfilerSettings

新增：
- `maxTimelineEvents`
- `maxResourceAttributions`

## RuntimeProfilerModule

新增：
- `recordTimelineEvent(input)`
- `getTimelineEvents(options?)`
- `clearTimelineEvents()`
- `upsertResourceAttribution(input)`
- `removeResourceAttribution(id)`
- `getResourceAttributions(options?)`
- `clearResourceAttributions()`

## RuntimeProfilerSnapshot

新增：
- `timeline`
- `timelineSummary`
- `resources`
- `resourceSummary`

## 新增类型

新增 Timeline 类型、资源归因类型、查询参数和摘要类型，均由 `src/diagnostics/runtime-profiler-types.ts` 导出。