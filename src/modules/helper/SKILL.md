---
name: helper
title: "fl-framework helper 模块"
tags: ["module", "helper", "domain"]
---

# helper 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：helper
- **路径**：src/helper

## 主要职责

- 提供跨模块可复用的辅助能力
- 当前主要承载压缩/解压相关 helper 封装
- 为后续扩展更多引擎无关 helper 留出统一命名空间

## API 文档

- [docs/api/module-helper.md](../../../docs/api/module-helper.md)

## 关键公开能力

- `IFLIZipHelper`
- `FLZip`

## 依赖关系

- 上游依赖：`base` 异常与工具设施
- 同层协作：被资源加载、配置解析或项目工具链按需复用
- 下游影响：压缩数据处理链路与项目辅助功能扩展

## 测试要求

- 单元测试：覆盖 helper 模块核心业务规则和边界分支
- 集成测试：helper 缺失、压缩行为异常和调用容错
- 回归验证：关注对外 helper 命名与异常语义

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 源码索引：[../../SKILL.md](../../SKILL.md)
