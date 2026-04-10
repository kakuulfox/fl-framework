---
name: util
title: "fl-framework util 模块"
tags: ["module", "util", "domain"]
---

# util 模块

> 层级：第 3 层（模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：util
- **路径**：src/util

## 主要职责

- 提供框架通用数据结构与轻量工具能力
- 承载不依赖具体业务模块的基础复用代码
- 为核心层与业务模块提供稳定、低耦合的容器工具

## API 文档

- [docs/api/module-util.md](../../../docs/api/module-util.md)

## 关键公开能力

- `Queue`
- `Stack`
- `LinkedList`
- `LinkedListNode`
- `UUIDGenerator`

## 依赖关系

- 上游依赖：少量依赖 `base` 中的日志与异常类型
- 同层协作：被 `base`、`task` 及其他模块作为底层工具直接复用
- 下游影响：容器行为、遍历顺序、异常语义会直接影响上层模块运行时稳定性

## 测试要求

- 单元测试：覆盖入队出队、栈操作、链表插入删除、UUID 递增等基础行为
- 集成测试：验证这些工具在任务队列、框架调度等真实场景中的可复用性
- 回归验证：修改容器实现时，重点检查顺序一致性、空集合边界和异常行为

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 基础模块文档：[../../../docs/api/module-base.md](../../../docs/api/module-base.md)
