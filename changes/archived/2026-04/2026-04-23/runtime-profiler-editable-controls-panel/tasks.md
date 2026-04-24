---
feature: runtime-profiler-editable-controls-panel
created: 2026-04-23
optional_steps:
  - code_review
---

## 任务清单

- [x] 完成 change proposal，明确 editable controls panel 的边界与目标。
- [x] 在 `template-debug-ui-ctrl.ts` 中接入 `captureControlSnapshot()`，维护 controls 面板的选中项、详情文本与可视化编辑卡片。
- [x] 让 controls 面板支持上一项 / 下一项、布尔切换、数值步进与 Reset，并统一通过 `updateControlValue()` 回写到核心模块。
- [x] 修复 controls / history / toolbar 文案中的编码残留，确保示例 UI 与构建脚本可稳定通过。
- [x] 更新 `src/modules/diagnostics/SKILL.md`，记录 controls panel 的推荐接线方式。
- [x] 更新 `examples/SKILL.md`，说明 Cocos 示例中的 editable control plane 能力。
- [x] 重新生成 `SKILL.index.json`。
- [x] 执行 TypeScript、regression、Cocos build/template check、OSpec verify/archive check，并同步 `verification.md` / `review.md` / `state.json`。