---
feature: runtime-profiler-panel-driven-debug-ui
created: 2026-04-23
optional_steps:
  - code_review
---

## 任务清单

- [x] 补齐本次 change 的 proposal、tasks、review、verification 和 state 文档。
- [x] 重构 `template-debug-ui-ctrl.ts` 的 topic 模型，把 panel 集合改为由 inspector snapshot 驱动。
- [x] 保留 `history` 合成页，并处理 panel 导航顺序、选中态回退和失效 topic 清理。
- [x] 验证详情文本、搜索提示、toolbar、图表和日志模式在动态 topic 下继续可用。
- [x] 更新示例工程技能文档，说明 `template-debug` 现在按 profiler inspector panel 驱动导航。
- [x] 重新生成 `SKILL.index.json`。
- [x] 执行 Cocos 模板检查和 OSpec 验证，并回填 `verification.md`、`review.md`、`state.json`。
