---
feature: runtime-profiler-diagnostic-bundle-sinks
created: 2026-04-24
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 任务清单

- [x] 补充 `RuntimeProfilerDiagnosticBundleSink`、dispatch options/result/summary 类型。
- [x] 在 `RuntimeProfilerModule` 中实现 sink 注册、移除、查询和分发。
- [x] 将 `dispatchBundle` action 接入 controls/inspector action 协议。
- [x] 增加回归测试覆盖成功、失败、缺失 sink 和 action 分发。
- [x] 更新运行时 Profiler 文档，说明 copy/export 与 dispatch/upload 的关系。
- [x] 更新 diagnostics 模块 `SKILL.md`，记录新的跨引擎诊断出口。
- [x] 重建 `SKILL.index.json`。
- [x] 完成 code_review / design_doc / api_change_doc 可选步骤记录。
- [x] 执行 TypeScript、回归测试、Cocos script 构建、示例检查、OSpec 验证。
- [x] 更新 `verification.md`、`review.md`、`state.json`，完成归档检查。

## 可选步骤记录

- [x] code_review：见 `review.md`，自检未发现阻塞问题。
- [x] design_doc：本 change 设计边界记录在 `proposal.md` 与 `verification.md`，核心只提供同步分发协议，真实上传/落盘由业务 sink 承接。
- [x] api_change_doc：见 `docs/runtime-profiler-mobile-console.zh-CN.md` 与 `src/modules/diagnostics/SKILL.md` 的 Diagnostic Bundle Sink / Dispatch 说明。