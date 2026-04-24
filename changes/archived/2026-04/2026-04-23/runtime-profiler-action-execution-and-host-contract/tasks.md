---
feature: runtime-profiler-action-execution-and-host-contract
created: 2026-04-23
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## 任务清单

- [x] 完成 change proposal，明确 action execution 与 host adapter contract 的边界。
- [x] 扩展 runtime profiler 公共类型，补齐 action request/result/context 与 unified host adapter contract。
- [x] 在 `RuntimeProfilerModule` 中实现 action execution API，并保留 `setRenderSampler()` / `setMemorySampler()` 兼容行为。
- [x] 调整 Cocos profiler sampler 与 bootstrap，改为使用 unified host adapter 接线。
- [x] 更新 `template-debug`，让示例层通过核心 action execution 执行动作，而不是自己硬编码 profiler 动作语义。
- [x] 补回归测试，覆盖 action execution、copy report、clear logs、toggle/configure 和宿主 adapter 兼容。
- [x] 更新 diagnostics 文档、移动端 profiler 文档、API 产物和示例发布产物。
- [x] 补齐 `adr.md`、`design.md`、`api-change.md`，记录本轮架构/API 变更。
- [x] 运行验证并更新 `review.md`、`verification.md`、`state.json`。
- [x] 通过 `ospec verify` 与 `ospec archive --check`。
