---
name: mvvm
title: "fl-framework mvvm 模块"
tags: ["module", "mvvm", "domain"]
---

# mvvm 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：mvvm
- **路径**：src/mvvm

## 主要职责

- 提供 MVVM 数据绑定能力与上下文订阅管理
- 对项目侧暴露绑定配置和数据基类，而不是具体 UI 宿主实现
- 当前实现同时包含 DevTools 级调试入口

## API 文档

- [docs/api/module-mvvm.md](../../../docs/api/module-mvvm.md)

## 关键公开能力

- `MVVM`
- `IMVVMConfig`
- `IMVVMType`
- `MVVMDataBase`

## 依赖关系

- 上游依赖：响应式实现、基础事件与宿主调试环境
- 同层协作：与 `ui`、项目表现层和调试工具协同
- 下游影响：绑定上下文、属性订阅和调试接入方式

## 测试要求

- 单元测试：覆盖 mvvm 模块核心业务规则和边界分支
- 集成测试：手动 dispose、属性订阅、调试暴露与上下文清理
- 回归验证：关注订阅索引清理和调试入口副作用

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)
