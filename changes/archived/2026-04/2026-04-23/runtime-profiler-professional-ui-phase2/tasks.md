---
feature: runtime-profiler-professional-ui-phase2
created: 2026-04-23
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 完成 change 设计文档、ADR 和 API 变更说明。
- [x] 扩展 RuntimeProfiler Inspector 协议，增加 panel 可视化类型、图表数据、资源依赖图和分页/过滤元信息。
- [x] 增强 `RuntimeProfilerModule.captureInspectorSnapshot()` 输出，生成性能曲线、内存曲线、资源依赖图、日志 panel 数据和规则摘要。
- [x] 补充回归测试，覆盖新增 Inspector 可视化协议、资源 graph、日志脱敏与 panel 数据。
- [x] 优化 Cocos `template-debug`，增加产品级详情交互：图表区域、过滤/搜索/分页、导出/复制报告入口。
- [x] 校正 Cocos `template-profiler` HUD 与详情层级/点击入口，保持右上角小卡片不挡主要 UI。
- [x] 更新 diagnostics `SKILL.md`、移动端 profiler 文档和 API 文档/类型产物。
- [x] 重新构建 Cocos dist，并同步 `examples/cocos/cocos-start-template/libs/fl-framework`。
- [x] 执行 TypeScript、回归测试、Cocos 模板检查，并更新 `verification.md`、`review.md`、`state.json`。
- [x] 重新生成 `SKILL.index.json`，通过 `ospec verify` 与 `ospec archive --check`。
