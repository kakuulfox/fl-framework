---
name: entries
title: "fl-framework entries 模块"
tags: ["module", "entries", "domain"]
---

# entries 模块

> 层级：第 3 层（模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：entries
- **路径**：src/entries

## 主要职责

- 统一维护框架不同构建入口的导出组合
- 定义“核心层-only / 单引擎 / 全量适配器”几种发布形态
- 为 `gulp` 构建、最终 `.d.ts` 暴露面和项目侧 `import { xxx } from "fl-framework"` 提供稳定入口

## API 文档

- [docs/api/module-entries.md](../../../docs/api/module-entries.md)

## 关键公开能力

- `fl-framework.core`
- `fl-framework.cocos`
- `fl-framework.unity`
- `fl-framework.godot`
- `fl-framework.all`
- 根入口 `src/fl-framework.ts`

## 依赖关系

- 上游依赖：`src/fl-framework-core.ts`、`adapter/cocos`、`adapter/unity`、`adapter/godot`
- 同层协作：与 `docs/project/api-overview.md`、构建脚本、适配器导出治理策略保持一致
- 下游影响：最终 npm / gulp 产物导出面、项目组导入方式、示例工程接入方式

## 测试要求

- 单元验证：各 entry 指向的导出聚合是否符合预期
- 集成验证：不同构建 profile 下的入口产物与 `.d.ts` 是否一致
- 回归验证：新增适配器或调整默认入口时，同步更新文档、示例和导出检查

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 架构复核：[../../../docs/architecture-review-2026-04-07.zh-CN.md](../../../docs/architecture-review-2026-04-07.zh-CN.md)
