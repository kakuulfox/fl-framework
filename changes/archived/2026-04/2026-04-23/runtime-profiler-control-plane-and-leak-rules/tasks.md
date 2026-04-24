---
feature: runtime-profiler-control-plane-and-leak-rules
created: 2026-04-23
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 完成 change 设计文档、ADR 和 API 变更说明。
- [x] 扩展 Runtime Profiler 公开类型：control snapshot、control item、trend evidence，并补充 trend sample 与规则阈值。
- [x] 调整 `RuntimeProfilerModule.captureSnapshot()`，把 diagnostics/resource/log/render/memory 汇总为统一 trend sample。
- [x] 增加持续增长/泄漏规则，输出 `baseline/current/delta/window/sampleCount` 证据。
- [x] 增加 `controls` inspector panel，并增强 `rules` panel 表格/文本输出。
- [x] 更新 Cocos `template-debug` 导航，显示核心 `controls` panel。
- [x] 补充回归测试，覆盖控制面板、趋势采样和持续增长规则。
- [x] 更新 diagnostics `SKILL.md`、移动端 profiler 文档和 API 文档/类型产物。
- [x] 重建框架文档/发布产物，并同步 `examples/cocos/cocos-start-template/libs/fl-framework`。
- [x] 执行 TypeScript、回归测试、Cocos 模板检查，并更新 `verification.md`、`review.md`、`state.json`。
- [x] 重新生成 `SKILL.index.json`，通过 `ospec verify` 与 `ospec archive --check`。