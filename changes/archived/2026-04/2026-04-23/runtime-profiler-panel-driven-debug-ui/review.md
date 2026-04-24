---
feature: runtime-profiler-panel-driven-debug-ui
created: 2026-04-23
status: passed
optional_steps:
  - code_review
---

## Review 范围

- Cocos `template-debug` 是否真正变成 inspector panel 协议消费者，而不是继续维护一份重复的 panel 列表。
- 动态 panel 导航是否仍保留示例层需要的 `history` 合成页，并正确处理 panel 缺失与顺序变化。
- 详情区、搜索提示、日志切换和图表可视化是否继续围绕 selected panel 运作，没有引入空引用或 UI 回退问题。

## Findings

- 未发现阻塞问题。

## Decision

- [x] 可以继续实现
- [ ] 需要补充修改
- [x] 可以进入验证 / 归档流程
