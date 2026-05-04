---
feature: add-red-dot-module
created: 2026-05-05
optional_steps:
  - design_doc
  - api_change_doc
  - adr
  - code_review
---

## 任务清单

- [x] 1. 补充 `RedDotKey`、`defineRedDotKey()`、`defineRedDotTree()` 和 key 遍历工具。
- [x] 2. 实现 `RedDotModule` 的节点注册、规则注册、dirty 刷新、父链聚合、订阅通知和状态查询。
- [x] 3. 实现通用触发能力：数据标签、登录刷新、定时刷新、直接状态写入、首次查看规则。
- [x] 4. 对齐框架公开导出。
- [x] 5. 补充回归测试。
- [x] 6. 更新模块技能文档、API 文档、模块地图和 API 总览。
- [x] 7. 补充 design/api-change/ADR/code review 文档。
- [x] 8. 重新生成 `SKILL.index.json`。
- [x] 9. 执行验证并更新 `verification.md`。
