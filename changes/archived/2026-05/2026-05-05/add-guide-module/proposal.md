---
name: add-guide-module
status: archived
created: 2026-05-05T00:00:00.000Z
affects:
  - src/guide
  - src/fl-framework-core.ts
  - tests/regression
  - docs
flags:
  - public_api_change
  - cross_module
  - complex_feature
  - architecture_change
  - multi_file_change
---

## 背景

新手引导是游戏中复杂度很高的业务系统。它不仅包含点击引导和对话引导，还会覆盖剧情演出、镜头移动、临时暂停游戏表现、等待 UI 或实体 ready、监听业务事件等流程。项目侧如果把这些能力散落到 UI、战斗、剧情和任务系统中，会导致流程侵入、状态难恢复、异常时锁不释放、跨引擎复用困难。

框架需要提供一套引导运行时内核，让项目侧声明引导树、流程、步骤和动作，并通过宿主适配器执行具体 UI/镜头/剧情表现。框架不内置具体游戏剧情，也不绑定 Cocos/Godot/Unity 的节点结构。

## 目标

- 新增 `GuideModule`，统一管理引导 flow 的注册、启动、步骤推进、事件触发、状态订阅、进度持久化和异常清理。
- 新增对象式 `GuideKey` 与 `defineGuideTree()`，避免项目侧裸字符串 key 冲突。
- 提供 step/action 编排模型，支持点击、对话、镜头、剧情、等待事件、暂停等通用动作类型，同时允许项目侧扩展自定义动作。
- 提供 lock 机制，确保输入锁、UI 锁、战斗锁、镜头锁等资源在完成、跳过、失败或销毁时都能释放。
- 提供 progress adapter 协议，可接入 `StorageModule`、Godot 项目存档或项目自定义持久化。

## 范围

**涉及：**
- `src/guide`：key、类型、模块实现。
- `src/fl-framework-core.ts`：公开导出 `guide` 命名空间与 `GuideModule`。
- `tests/regression/index.ts`：覆盖对象 key、重复注册、动作执行、事件等待、锁释放、进度跳过和导出面。
- `docs/api/module-guide.md`、`src/modules/guide/SKILL.md`、项目模块地图和 API 总览。
- OSpec design/api-change/ADR/code review 记录。

**不涉及：**
- 不内置 GodMud2 的具体剧情、任务、战斗或 UI 文案。
- 不直接创建 Cocos/Godot/Unity 的遮罩节点、摄像机动画或 timeline 资源。
- 不替代项目侧剧情脚本系统，只提供可组合的运行时编排协议。

## 验收标准

- [ ] 项目侧可以通过 `defineGuideTree()` 声明强类型引导 key，不需要传裸字符串。
- [ ] `GuideModule` 可以注册 flow、按条件启动、顺序执行 actions、推进 step 并完成 flow。
- [ ] `waitEvent` 类步骤可以由 `notifyEvent()` 非侵入式推进。
- [ ] 引导锁在正常完成、跳过、失败和 destroy 时都会释放。
- [ ] progress adapter 可以让已完成 flow 被跳过，也可以按项目策略重置。
- [ ] 框架根入口导出 `guide` 命名空间和 `GuideModule`。
- [ ] 回归测试、JSDoc、API 文档和 OSpec 验证通过。
