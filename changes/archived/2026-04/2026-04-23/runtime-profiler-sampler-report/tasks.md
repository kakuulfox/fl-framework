---
feature: runtime-profiler-sampler-report
created: 2026-04-23
optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 补齐 change 设计、ADR 和 API 变更说明。
- [x] 扩展 `RuntimeMemorySnapshot`，支持跨引擎总内存、已用内存、GPU/Texture/Buffer/Audio/Native/Managed 指标。
- [x] 新增 `IRuntimeProfilerMemorySampler` 与采样上下文类型。
- [x] `RuntimeProfilerModule` 支持 `setMemorySampler()`、聚合 memory sampler，并将 memory 趋势和健康检查接入新字段。
- [x] 新增 `RuntimeProfilerReport`、`RuntimeProfilerReportOptions`、`createReport()` 和 `exportReportText()`。
- [x] Cocos RuntimeProfiler sampler 同时实现 render sampler 与 memory sampler。
- [x] Cocos bootstrap 注册 memory sampler。
- [x] 补充回归测试。
- [x] 更新 diagnostics 模块 `SKILL.md` 与 `SKILL.index.json`。
- [x] 执行验证并更新 `verification.md` 与 `review.md`。