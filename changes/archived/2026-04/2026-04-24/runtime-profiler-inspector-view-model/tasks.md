---
feature: runtime-profiler-inspector-view-model
created: 2026-04-24
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 任务清单

- [x] 完成 change proposal，明确本轮做跨引擎 inspector view-model，不重做预制体。
- [x] 新增 `runtime-profiler-inspector-view.ts`，实现 tabs、selected panel、过滤、搜索、换行、分页、copy text。
- [x] 在 `RuntimeProfilerModule` 增加 `captureInspectorView()` 便捷 API。
- [x] 从 `diagnostics/index.ts` 和 `fl-framework-core.ts` 导出新 API。
- [x] 让 Cocos `template-debug-ui-ctrl.ts` 在 inspector panel detail 中消费核心 view model。
- [x] 增加回归测试覆盖 helper、module method、顶层导出、过滤/分页/搜索。
- [x] 更新 profiler 文档与 diagnostics `SKILL.md`。
- [x] 重新生成 `SKILL.index.json`。
- [x] 执行验证并更新 `verification.md`、`review.md`、`state.json`。

## 可选步骤记录

- [x] code_review：自检公共 API、分页边界、过滤/搜索行为和 Cocos 示例集成，未发现阻塞问题。
- [x] design_doc：在 proposal/review/docs 中记录 view model 与引擎 UI 的边界。
- [x] api_change_doc：更新 docs 与 diagnostics skill，说明新公开 API。