---
name: task
title: "fl-framework task 模块"
tags: ["module", "task", "domain"]
---

# task 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：task
- **路径**：src/task

## 主要职责

- 负责框架任务系统、异步任务链和任务代理池公开能力
- 将任务模块与基础层 `FLAsyncTaskQueue`、`TaskPool` 等能力统一收敛到公开导出面
- 为项目侧提供可组合的任务执行、取消、进度与状态查询能力

## API 文档

- [docs/api/module-task.md](../../../docs/api/module-task.md)

## 关键公开能力

- `TaskModule`
- `ITaskModule`
- `TaskBase`
- `TaskStatus`
- `FLAsyncTask`
- `FLAsyncTaskQueue`
- `FLAsyncTaskChain`
- `TaskPool`
- `ITaskAgent`
- `TaskInfo`
- `taskInfra`

## 导出治理说明

- `task` 当前仍是兼容保留的宽边界命名空间
- `taskInfra` 是新增的基础设施别名，用于承载异步任务队列、任务池和代理任务等底层能力
- 建议新项目把 `task` 视为业务任务模块语义，把 `taskInfra` 视为基础任务设施语义

## 依赖关系

- 上游依赖：`base` 异步任务队列、任务池、引用池
- 同层协作：可与 `procedure`、`fsm`、业务模块执行流协同
- 下游影响：项目异步编排、任务代理生命周期、调试与进度统计

## 测试要求

- 单元测试：覆盖 task 模块核心业务规则和边界分支
- 集成测试：覆盖取消、失败恢复、并行进度、任务池销毁与默认优先级
- 回归验证：重点覆盖模块导出面与基础任务设施耦合边界

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 设计说明：[../../../docs/design/default-entry-governance.zh-CN.md](../../../docs/design/default-entry-governance.zh-CN.md)
