---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
---

## 上下文引用

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**模块技能：**
- diagnostics 模块技能: [src/modules/diagnostics/SKILL.md](../../../../../src/modules/diagnostics/SKILL.md)
- examples 模块技能: [examples/SKILL.md](../../../../../examples/SKILL.md)

## 任务清单

- [x] 扩展 Runtime Profiler 公共类型，定义 Timeline 与资源归因协议。
- [x] 扩展 RuntimeProfilerModule，提供事件/资源记录、查询、裁剪和快照输出。
- [x] 让 warn/error 日志进入 Timeline 事件流，形成移动端排障时间线。
- [x] 增加回归测试覆盖 Timeline 与资源归因能力。
- [x] 更新 Runtime Profiler 文档、diagnostics SKILL 与 API 总览。
- [x] 补齐 ADR、API change、design 和 code review 记录。
- [x] 重新生成 `SKILL.index.json` 并执行验证。