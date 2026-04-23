---
feature: runtime-profiler-auto-instrumentation
created: 2026-04-23
status: active
---

## API 变更

### 新增 base API

- `RuntimeProfilerTraceSink`
- `addRuntimeProfilerTraceSink(sink)`
- `removeRuntimeProfilerTraceSink(sink)`
- `recordRuntimeProfilerTimelineEvent(input)`
- `upsertRuntimeProfilerResourceAttribution(input)`
- `removeRuntimeProfilerResourceAttribution(id)`

### 兼容性

- 仅新增 API，不修改现有 RuntimeProfilerModule 查询/快照接口。
- trace API 在没有 sink 时安全 no-op。
- sink 分发异常不会向业务模块传播。
