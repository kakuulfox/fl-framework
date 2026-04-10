---
name: ui
title: "fl-framework ui 模块"
tags: ["module", "ui", "domain"]
---

# ui 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：ui
- **路径**：src/ui

## 主要职责

- 负责 UI 控制器打开、关闭、分组、回收和生命周期调度
- 与资源模块协同管理 UI 依赖资源、实例 scope 和会话 scope
- 向适配器层暴露 UI 控件辅助器、分组辅助器和宿主绑定点

## API 文档

- [docs/api/module-ui.md](../../../docs/api/module-ui.md)

## 关键公开能力

- `UIModule`
- `IUIModule`
- `IUICtrl`
- `IUICtrlHelper`
- `IUIGroup`
- `IUIGroupHelper`
- `UIShowConfig`
- `UICtrlInfo`
- UI 打开/关闭相关事件参数

## 依赖关系

- 上游依赖：`base`、引用池、对象池、`asset`
- 同层协作：与 `asset`、`event`、适配器 UI helper / group helper 协同
- 下游影响：项目 UI 配置表、宿主节点层级、资源释放闭环和交互调试链路

## 测试要求

- 单元测试：覆盖 ui 模块核心业务规则和边界分支
- 集成测试：覆盖重复打开、关闭失败回滚、回收队列、资产 scope 生命周期
- 回归验证：重点覆盖 UI 与资源释放、对象池、适配器控件挂载协作

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)
