---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 补齐 change 设计、ADR 和 API 变更说明。
- [x] 新增 RuntimeProfiler inspector 相关类型。
- [x] `RuntimeProfilerModule` 新增 `captureInspectorSnapshot()`。
- [x] `RuntimeProfilerModule` 新增 `exportInspectorText()`。
- [x] 将 frame/render/memory/log/timeline/resource/health 转为通用 inspector panels。
- [x] 将 RuntimeDiagnostics sections 转为通用 inspector panels。
- [x] 补充回归测试。
- [x] 更新 diagnostics 模块 `SKILL.md` 与 `SKILL.index.json`。
- [x] 执行验证并更新 `verification.md` 与 `review.md`。