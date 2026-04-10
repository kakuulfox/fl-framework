---
name: fsm
title: "fl-framework fsm 模块"
tags: ["module", "fsm", "domain"]
---

# fsm 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：fsm
- **路径**：src/fsm

## 主要职责

- 提供有限状态机实例、状态切换和模块级注册能力
- 为 `procedure` 以及项目侧流程控制提供状态运行基础设施
- 统一 FSM 生命周期、状态切换异常处理与销毁语义

## API 文档

- [docs/api/module-fsm.md](../../../docs/api/module-fsm.md)

## 关键公开能力

- `FSMModule`
- `IFSMModule`
- `IFSM`
- `FSMBase`
- `FSMState`

## 依赖关系

- 上游依赖：`base`、引用池、异常模型
- 同层协作：与 `procedure`、`task` 和项目流程系统协同
- 下游影响：全局流程、业务状态机和销毁恢复语义

## 测试要求

- 单元测试：覆盖 fsm 模块核心业务规则和边界分支
- 集成测试：create/start/change/destroy 失败恢复与 module shutdown 路径
- 回归验证：重点覆盖重复 key、无效 owner、切换失败和销毁顺序

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 关联模块：[../../../src/procedure/index.ts](../../../src/procedure/index.ts)
