---
name: object-pool
title: "fl-framework object-pool 模块"
tags: ["module", "object-pool", "domain"]
---

# object-pool 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：object-pool
- **路径**：src/object-pool

## 主要职责

- 提供对象池、对象池模块和对象实例生命周期控制
- 负责容量、过期、优先级和自动释放策略
- 为 UI、Entity 等复用场景提供统一池化基础设施

## API 文档

- [docs/api/module-object-pool.md](../../../docs/api/module-object-pool.md)

## 关键公开能力

- `FLObjectPoolModule`
- `IObjectPoolModule`
- `IObjectPool`
- `FLObject`
- `FLObjectInfo`
- `ObjectPool`
- `ObjectPoolBase`

## 依赖关系

- 上游依赖：`base`、异常模型和时间/优先级策略
- 同层协作：与 `ui`、`entity`、任务与缓存复用链路协同
- 下游影响：对象复用、容量控制、回收时机和性能表现

## 测试要求

- 单元测试：覆盖 object-pool 模块核心业务规则和边界分支
- 集成测试：重复注册、双重回收、零值配置、wrapper object 兼容
- 回归验证：自动释放策略、容量边界和回调触发次数

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 源码索引：[../../SKILL.md](../../SKILL.md)

## Runtime Profiler 自动埋点

- `FLObjectPoolModule` 在对象池创建和销毁时自动写入 profiler timeline。
- 对象池诊断应聚合池数量、对象总量、可释放对象、容量策略和复用热点，帮助定位内存与频繁分配问题。
- UI、Entity、资源句柄等复用链路应优先复用对象池模块的数据，不在各 adapter 中重复维护私有统计。
