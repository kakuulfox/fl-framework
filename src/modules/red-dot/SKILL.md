---
name: red-dot
title: "fl-framework red-dot 模块"
tags: ["module", "red-dot", "ui", "runtime"]
---

# red-dot 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：red-dot
- **路径**：`src/red-dot`

## 主要职责

- 提供框架级红点状态引擎，统一管理游戏中任务、邮件、活动、功能开启、登录周期和服务端推送等红点来源。
- 通过 `RedDotKey` 对象和 `defineRedDotTree()` 声明式红点树避免业务侧裸字符串 key。
- 使用 dirty 队列局部刷新，状态变化后仅向父链传播，避免全树扫描。
- 支持规则回调、数据标签刷新、登录刷新、定时刷新、直接状态写入和首次查看类规则。
- 提供订阅接口供 UI 层绑定红点显隐和数量。

## API 文档

- [docs/api/module-red-dot.md](../../../docs/api/module-red-dot.md)

## 关键公开能力

- `RedDotModule`
- `RedDotKey`
- `defineRedDotKey`
- `defineRedDotTree`
- `collectRedDotKeys`
- `RedDotState`
- `RedDotRule`
- `RedDotScheduleOptions`
- `RedDotFirstSeenOptions`

## 使用约定

- 项目侧应集中声明红点树，例如 `const RedDots = defineRedDotTree("godmud2", { Main: { Task: { Daily: null } } })`。
- 业务代码应传 `RedDots.Main.Task.Daily` 这样的 key 对象，不直接手写 `"Main.Task.Daily"`。
- 红点规则只读取业务数据并返回 `boolean | number`，数据变化时通过 `markDirty()` 或 `markDirtyByTag()` 触发。
- 父节点默认按子节点数量求和，可通过 `registerNode(key, { aggregate })` 调整为 `any`、`max` 或 `self`。
- UI 绑定使用 `bind(key, listener)`，listener 只在状态变化时收到通知。

## 依赖关系

- 上游依赖：`base` 模块的 `FLFrameworkModule` 与 `FlFrameworkException`
- 同层协作：`storage` 可为首次查看类规则提供持久化，`network` 可把服务端红点推送转成 `applyServerState()` 或 `markDirtyByTag()`，`ui` 可订阅红点状态并显示。
- 下游影响：Cocos/Godot/Unity adapter 后续可基于 `bind()` 增加宿主 UI 绑定 helper。

## 测试要求

- 覆盖对象 key 声明、重复 key 拒绝、父子聚合、dirty 标签刷新、登录刷新、定时刷新、首次查看和服务端状态写入。
- 验证红点订阅不会在状态未变化时重复通知。
- 新增公开 API 时同步更新 JSDoc、API 文档、回归测试和导出检查。

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
