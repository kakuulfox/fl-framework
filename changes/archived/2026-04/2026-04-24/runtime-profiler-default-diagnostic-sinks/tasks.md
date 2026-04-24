---
feature: runtime-profiler-default-diagnostic-sinks
created: 2026-04-24
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 任务清单

- [x] 新增默认 sink 类型与实现：memory、file payload、remote queued。
- [x] 新增 `createRuntimeProfilerDefaultDiagnosticBundleSinks()` 与 `registerRuntimeProfilerDefaultDiagnosticBundleSinks()` helper。
- [x] 从 diagnostics index 与 core 顶层导出新增 API。
- [x] 增加回归测试覆盖默认 sink 行为和 `dispatchBundle` action。
- [x] 更新 Runtime Profiler 文档与 diagnostics `SKILL.md`。
- [x] 重建 `SKILL.index.json`。
- [x] 完成 code_review / design_doc / api_change_doc 可选步骤记录。
- [x] 执行 TypeScript、回归测试、Cocos 构建、示例检查、OSpec 验证。
- [x] 更新 `verification.md`、`review.md`、`state.json`，完成归档检查。

## 可选步骤记录

- [x] code_review：见 `review.md`，自检未发现阻塞问题。
- [x] design_doc：本 change 设计边界记录在 `proposal.md` 与 `review.md`，默认 sink 只提供跨引擎载荷与队列，不直接绑定平台 I/O。
- [x] api_change_doc：见 `docs/runtime-profiler-mobile-console.zh-CN.md` 与 `src/modules/diagnostics/SKILL.md` 的默认 sink 说明，Typedoc 已重新生成。