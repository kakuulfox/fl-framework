---
feature: add-guide-module
created: 2026-05-05
optional_steps:
  - design_doc
  - api_change_doc
  - adr
  - code_review
---

## 任务清单

- [x] 1. 补充 `GuideKey`、`defineGuideKey()`、`defineGuideTree()` 和 key 遍历工具。
- [x] 2. 定义 flow、step、action、condition、lock、host adapter、progress adapter 和运行态类型。
- [x] 3. 实现 `GuideModule` 的 flow 注册、启动、步骤推进、action 执行、事件触发、订阅、进度写入和状态查询。
- [x] 4. 实现 lock acquire/release 和异常清理，保证失败、跳过、destroy 都释放宿主资源。
- [x] 5. 对齐框架公开导出。
- [x] 6. 补充回归测试。
- [x] 7. 更新模块技能文档、API 文档、模块地图和 API 总览。
- [x] 8. 补充 design/api-change/ADR/code review 文档。
- [x] 9. 重新生成 `SKILL.index.json`。
- [x] 10. 执行验证并更新 `verification.md`。
