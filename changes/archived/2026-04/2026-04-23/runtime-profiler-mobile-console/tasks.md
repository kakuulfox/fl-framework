---
feature: runtime-profiler-mobile-console
created: 2026-04-21
optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
  - plan_doc
---

## 上下文引用

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**模块技能：**
- base 模块技能: [src/modules/base/SKILL.md](../../../../../src/modules/base/SKILL.md)
- diagnostics 模块技能: [src/modules/diagnostics/SKILL.md](../../../../../src/modules/diagnostics/SKILL.md)
- examples 模块技能: [examples/SKILL.md](../../../../../examples/SKILL.md)

## 任务清单

- [x] 补齐 change 设计文档、ADR、计划文档和 API 变更说明。
- [x] 扩展 `FLLogger` 日志 sink 能力，保证兼容现有自定义 logger。
- [x] 新增 `RuntimeProfilerModule`、Profiler 类型定义和 diagnostics 导出。
- [x] 将 Cocos bootstrap 接入 Profiler 模块默认创建。
- [x] 重构 Cocos `template-profiler`，改为消费 `RuntimeProfilerModule.captureSnapshot()`。
- [x] 扩展 Cocos `template-debug`，增加移动端日志页签。
- [x] 补充回归测试覆盖日志 sink 与 Runtime Profiler。
- [x] 更新运行时诊断文档、模块 `SKILL.md`、示例说明与 `SKILL.index.json`。
- [x] 执行 `npm run check:cocos-template`、TypeScript/构建回归验证，并更新 `verification.md`。
- [x] 完成 code review 记录与 archive readiness check。