---
name: storage
title: "fl-framework storage 模块"
tags: ["module", "storage", "persistence"]
---

# storage 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：storage
- **路径**：`src/storage`

## 主要职责

- 提供统一的分级键值存储入口，避免项目侧直接散落调用 `localStorage`、`sys.localStorage` 或宿主自定义存储。
- 支持全局、账号级、角色级、会话级和自定义层级。
- 统一命名空间、层级路径和业务 key 的组合方式，降低跨项目和跨引擎 key 冲突风险。
- 通过 `IStorageBackend` 对接浏览器、Cocos、Godot、Unity 或项目侧自定义持久化实现。

## API 文档

- [docs/api/module-storage.md](../../../docs/api/module-storage.md)

## 关键公开能力

- `StorageModule`
- `StorageScopeType`
- `StorageScopeContext`
- `StorageScopeInput`
- `StorageScopes`
- `StorageScopeOptions`
- `ResolvedStorageKey`
- `IStorageBackend`
- `StorageLike`
- `MemoryStorageBackend`
- `BrowserLocalStorageBackend`
- `HookStorageBackend`

## 使用约定

- 简单全局读写可以不传 scope，或直接传 `StorageScopeType.Global`。
- 账号、角色、会话级数据推荐用 `StorageScopes.account()`、`StorageScopes.role()`、`StorageScopes.character()`、`StorageScopes.session()` 构造上下文，减少项目侧手写对象。
- `StorageScopeContext` 仍是完整表达形式，用于需要 `namespace`、`segments` 或项目自定义 scope 字符串的场景。
- `setDefaultScope()` 可绑定当前账号或角色上下文；后续读写可直接传 `StorageScopeType.Account` / `StorageScopeType.Character` 来选择层级。

## 依赖关系

- 上游依赖：`base` 模块的 `FLFrameworkModule` 与 `FlFrameworkException`
- 同层协作：本地化、账号系统、存档系统、项目配置和调试能力可复用 storage 模块
- 下游影响：Cocos/Godot/Unity adapter 提供宿主后端接入

## 测试要求

- 单元/回归测试：覆盖全局、账号、角色、会话和自定义层级的 key 隔离。
- 后端测试：覆盖 memory、browser localStorage、Cocos `sys.localStorage`、Godot/Unity hook backend。
- 易用性测试：覆盖 `StorageScopeType` 直传与 `StorageScopes` 便捷工厂。
- 边界测试：缺失账号/角色/会话 id、非法 key、JSON 解析失败和按 scope 清理。

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)
