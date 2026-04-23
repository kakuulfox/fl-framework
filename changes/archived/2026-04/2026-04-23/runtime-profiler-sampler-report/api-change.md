---
feature: runtime-profiler-sampler-report
created: 2026-04-23
status: active
---

## API 变更

### 新增类型

- `IRuntimeProfilerMemorySampler`
- `RuntimeProfilerMemorySamplerContext`
- `RuntimeProfilerReportOptions`
- `RuntimeProfilerReport`

### 扩展类型

- `RuntimeMemorySnapshot` 新增 total/used/free/native/managed/gpu/texture/buffer/audio memory 字段，以及 metrics/notes。
- `RuntimeProfilerSnapshot.memory` 继续使用 `RuntimeMemorySnapshot`，但现在可能包含 adapter 补充的引擎内存指标。

### 新增方法

- `RuntimeProfilerModule.setMemorySampler(sampler)`
- `RuntimeProfilerModule.createReport(options)`
- `RuntimeProfilerModule.exportReportText(options)`

### 兼容性

- 未注册 memory sampler 时行为不变，仍使用默认 JS/Node 内存采样。
- 新字段均为可选字段。
- Cocos 现有 `CocosRuntimeProfilerRenderSampler` 类名保持不变，只是额外实现 memory sampler。