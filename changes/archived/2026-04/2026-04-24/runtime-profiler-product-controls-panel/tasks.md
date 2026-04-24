---
feature: runtime-profiler-product-controls-panel
created: 2026-04-24
optional_steps:
  - code_review
---

## 任务清单

- [x] 完成 change proposal，明确本轮只做 Cocos 示例 controls 面板产品化，不扩展核心 API。
- [x] 扩展 `template-debug-ui-ctrl.ts` 的 controls 状态，增加 category、search hint、writable 过滤和 step mode。
- [x] 重构 controls 详情文本和可视化卡片，展示分组、过滤、可写态、选中项和 step 信息。
- [x] 调整 controls 按钮动作，支持 category 切换、All/Writable 切换、Fine/Coarse 切换、数值调整和 Reset。
- [x] 更新 `src/modules/diagnostics/SKILL.md` 与 `examples/SKILL.md`。
- [x] 重新生成 `SKILL.index.json`。
- [x] 执行验证并更新 `verification.md`、`review.md`、`state.json`。