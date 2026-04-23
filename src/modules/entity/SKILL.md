---
name: entity
title: "fl-framework entity 模块"
tags: ["module", "entity", "domain"]
---

# entity 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：entity
- **路径**：src/entity

## 主要职责

- 负责实体展示、隐藏、分组、回收与运行时状态管理
- 与资源模块协同管理实体 prefab、实例资源和宿主对象绑定
- 向适配器层暴露实体辅助器、实体组辅助器和宿主实体包装点

## API 文档

- [docs/api/module-entity.md](../../../docs/api/module-entity.md)

## 关键公开能力

- `EntityModule`
- `IEntityModule`
- `IEntity`
- `IEntityHelper`
- `IEntityGroup`
- `IEntityGroupHelper`
- `EntityInfo`
- `EntityStatus`
- 实体事件参数

## 依赖关系

- 上游依赖：`base`、对象池、`asset`
- 同层协作：与 `asset`、适配器 entity helper / group helper 协同
- 下游影响：项目实体配置表、prefab 加载链路、宿主场景层级与资源释放闭环

## 测试要求

- 单元测试：覆盖 entity 模块核心业务规则和边界分支
- 集成测试：覆盖 show/hide 回滚、回收队列、prefab 配置解析、资产 scope 生命周期
- 回归验证：重点覆盖实体与资源释放、对象池、适配器挂载协作

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)

## Runtime Profiler 自动埋点

- `EntityModule` 在实体 group 注册、show 请求、资源加载成功/失败/取消、attach/detach、show 成功/失败和 hide 完成时自动写入 profiler timeline。
- 实体诊断应能回答“哪些实体正在显示、归属哪个 group、依赖哪些资源、是否处于加载或回收链路中”。
- 引擎 adapter 负责补充宿主节点、场景层级和 prefab 资源映射，不应改变框架级实体生命周期语义。
