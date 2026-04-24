---
feature: runtime-profiler-action-execution-and-host-contract
created: 2026-04-23
status: passed
optional_steps:
  - code_review
---

## 审查范围

- `RuntimeProfilerModule` 的 action execution 是否真正把 profiler 动作收口到核心层。
- unified host adapter 是否保持旧 sampler 接口兼容，并且不把宿主差异泄漏到 UI 层。
- `template-debug` 是否直接消费核心 `actions` 协议，而不是继续在示例层维护按钮语义。
- 文档、API 产物、Cocos dist 与 regression 是否同步。

## Findings

- 未发现阻塞归档的问题。

## Decision

- [x] 可以继续实现
- [ ] 需要补充修改
- [x] 可以进入验证 / 归档流程
