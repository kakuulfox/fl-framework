---
name: localization
title: "fl-framework localization 模块"
tags: ["module", "localization", "domain"]
---

# localization 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：localization
- **路径**：src/localization

## 主要职责

- 负责语言切换、文本查询、格式化、本地持久化和多数据源加载
- 向项目侧暴露 source / storage 扩展点，以适配本地、远程和宿主持久化能力
- 保持语言事件、回退语言和占位符格式化语义一致

## API 文档

- [docs/api/module-localization.md](../../../docs/api/module-localization.md)

## 关键公开能力

- `LocalizationModule`
- `ILocalizationModule`
- `ILocalizationHelper`
- `ILocalizationSource`
- `ILocalizationStorage`
- `LanguageType`
- `LocalizationTextMap`
- `LocalizationFormatArgs`
- 事件参数与 `sources` / `storage` 扩展
- 兼容旧拼写导出 `i-locallization-module`

## 依赖关系

- 上游依赖：`base` 事件类型、宿主 helper、可选外部 fetch / storage
- 同层协作：与项目配置层、远程数据源、宿主本地存储协同
- 下游影响：UI 文案、项目语言切换流程、远程文本加载与缓存逻辑

## 测试要求

- 单元测试：覆盖 localization 模块核心业务规则和边界分支
- 集成测试：覆盖 restore/load/source/storage/format 行为和非法输入处理
- 回归验证：重点覆盖历史兼容导出、远程 source 与浏览器 storage 场景

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 项目接入说明：[../../../docs/project-usage-guide.zh-CN.md](../../../docs/project-usage-guide.zh-CN.md)
