---
name: event
title: "fl-framework event 模块"
tags: ["module", "event", "domain"]
---

# event 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：event
- **路径**：src/event

## 主要职责

- 提供统一事件模块、事件参数对象和事件分发能力
- 承接游戏内通用事件派发，而不是宿主引擎事件系统
- 与引用池协同减少事件参数对象分配与回收开销

## API 文档

- [docs/api/module-event.md](../../../docs/api/module-event.md)

## 关键公开能力

- `EventModule`
- `IEventModule`
- `GameEventArgs`
- 事件池与事件参数回收语义

## 依赖关系

- 上游依赖：`base`、引用池、通用类型
- 同层协作：与 `ui`、`entity`、`network`、`localization` 等事件消费方协同
- 下游影响：项目事件分发、事件参数生命周期和异常隔离

## 测试要求

- 单元测试：覆盖 event 模块核心业务规则和边界分支
- 集成测试：事件无处理器场景、处理器异常隔离、事件参数释放
- 回归验证：关注事件回收与多处理器并发路径

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 源码索引：[../../SKILL.md](../../SKILL.md)
