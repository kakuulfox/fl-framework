---
feature: runtime-profiler-diagnostic-bundle
created: 2026-04-24
optional_steps:
  - code_review
---

## 任务清单

- [x] 扩展 `runtime-profiler-types.ts`，新增环境信息、诊断包 options/result、copyBundle action kind 和 action result bundle 字段。
- [x] 在 `RuntimeProfilerModule` 实现 `captureEnvironmentInfo()`、`createDiagnosticBundle()`、`exportDiagnosticBundleJson()` 和 `copyBundle` 内置 action。
- [x] 让默认 inspector actions 暴露 `copyBundle`，保持现有 `copyReport` 兼容。
- [x] 在 Cocos sampler 实现 `captureEnvironmentInfo()`，采集 Cocos engine/platform/renderer/vendor/gfxAPI/userAgent 等可见信息。
- [x] 补充回归测试，覆盖 bundle 结构、JSON 导出、host 环境信息和 action 执行。
- [x] 更新 profiler 文档与 diagnostics skill。
- [x] 重新生成 `SKILL.index.json`。
- [x] 执行验证并更新 `verification.md`、`review.md`、`state.json`。