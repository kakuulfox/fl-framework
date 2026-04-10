---
name: procedure
title: "fl-framework procedure 模块"
tags: ["module", "procedure", "domain"]
---

# procedure 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：procedure
- **路径**：src/procedure

## 主要职责

- 提供全局流程控制能力，并在内部依赖 FSM 运行
- 统一管理流程初始化、重建、当前流程访问与销毁
- 作为项目启动流程和阶段切换的高层抽象

## API 文档

- [docs/api/module-procedure.md](../../../docs/api/module-procedure.md)

## 关键公开能力

- `ProcedureModule`
- `IProcedureModule`
- `ProcedureBase`

## 依赖关系

- 上游依赖：`fsm`、`base`、异常模型
- 同层协作：与 `fsm`、`task`、项目启动流程和阶段管理协同
- 下游影响：全局流程切换、初始化顺序和状态访问语义

## 测试要求

- 单元测试：覆盖 procedure 模块核心业务规则和边界分支
- 集成测试：reinitialize、destroy、current 访问和 FSM 集成路径
- 回归验证：无流程初始化、重建失败和 destroy 容错

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 关联模块：[../../../src/fsm/index.ts](../../../src/fsm/index.ts)
