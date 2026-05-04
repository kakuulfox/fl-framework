---
name: guide
title: "fl-framework guide 模块"
tags: ["module", "guide", "runtime", "ui"]
---

# guide 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：guide
- **路径**：`src/guide`

## 主要职责

- 提供框架级引导运行时内核，统一管理新手引导、剧情引导、点击引导、镜头引导和暂停类引导的编排。
- 通过 `GuideKey` 对象和 `defineGuideTree()` 声明式引导树避免业务侧裸字符串 key。
- 使用 `GuideFlow`、`GuideStep` 和 `GuideAction` 描述流程，具体表现由项目或引擎宿主 adapter 执行。
- 支持 `waitEvent` 与 `notifyEvent()`，让业务事件非侵入式推进引导。
- 提供 lock 机制，确保输入、UI、战斗、镜头、timeline 等宿主资源在完成、跳过、失败和 destroy 时释放。
- 提供 progress adapter 协议，让项目接入账号级、角色级或会话级存储。

## API 文档

- [docs/api/module-guide.md](../../../docs/api/module-guide.md)

## 关键公开能力

- `GuideModule`
- `GuideKey`
- `defineGuideKey`
- `defineGuideTree`
- `GuideFlow`
- `GuideStep`
- `GuideAction`
- `GuideState`
- `GuideHostAdapter`
- `GuideProgressAdapter`

## 使用约定

- 项目侧应集中声明引导树，例如 `const Guides = defineGuideTree("godmud2", { Main: { FirstBattle: null } })`。
- 业务代码应传 `Guides.Main.FirstBattle` 这样的 key 对象，不直接手写 `"Main.FirstBattle"`。
- `GuideModule` 不负责创建具体 UI 遮罩、镜头动画或剧情资源；这些能力应放在 `GuideHostAdapter`。
- 需要等待业务流程时，step 使用 `waitEvent`，业务侧在自然事件发生处调用 `notifyEvent()`。
- 涉及暂停、输入屏蔽或镜头控制的 step 应声明 `locks`，不要让宿主 adapter 自己长期持有未登记资源。

## 依赖关系

- 上游依赖：`base` 模块的 `FLFrameworkModule` 与 `FlFrameworkException`
- 同层协作：`storage` 可为 `GuideProgressAdapter` 提供持久化；`ui`、`entity`、`procedure`、`network` 可通过事件或 adapter 与 guide 协作。
- 下游影响：Cocos/Godot/Unity adapter 后续可基于 `GuideHostAdapter` 增加遮罩、相机和 timeline helper。

## 测试要求

- 覆盖对象 key 声明、重复 key 拒绝、flow/action 执行、事件等待、进度跳过、失败清理、跳过清理和 destroy 清理。
- 新增公开 API 时同步更新 JSDoc、API 文档、回归测试和导出检查。

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
