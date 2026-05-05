---
name: guide
title: "fl-framework guide 模块"
tags: ["module", "guide", "runtime", "ui"]
---

# guide 模块

> 层级：第 3 层，业务运行时模块文档
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- 项目：fl-framework
- 模块名：guide
- 路径：`src/guide`
- API 文档：[docs/api/module-guide.md](../../../docs/api/module-guide.md)

## 主要职责

- 提供框架级引导运行时内核，统一承载新手引导、点击引导、对话引导、剧情引导、镜头引导和战斗暂停类引导。
- 通过 `GuideKey` 和 `defineGuideTree()` 使用对象 key，避免业务侧裸字符串冲突。
- 通过 `GuideFlow`、`GuideStep` 和 `GuideAction` 描述流程，具体 UI、遮罩、镜头、timeline 和暂停表现交给 `GuideHostAdapter`。
- 通过 `waitEvent`、`triggerEvents` 和 `notifyEvent()` 支持非侵入式推进与配表式自动触发。
- 通过 flow/step 快照、step completion token 和 finish promise 处理异步动作、重复点击、skip/cancel 并发等重入问题。
- 通过 `locks` 统一申请和释放输入、UI、战斗、镜头、timeline 等宿主资源。
- 通过 `GuideProgressAdapter` 接入全局、账号、角色、会话或服务器进度。

## 使用约定

- 项目侧集中声明引导树，例如 `const Guides = defineGuideTree("godmud2", { Main: { FirstBattle: { Skill: null } } })`。
- 业务代码传 `Guides.Main.FirstBattle` 这样的对象 key，不直接手写 `"Main.FirstBattle"`。
- 配表式 flow 优先使用 `registerFlowConfig(namespace, config)`，并提供 `setConfigConditionResolver()` 解释条件 id。
- 大型项目中 flow 应尽量声明 `triggerEvents`，让空闲 `notifyEvent()` 只检查相关候选流程。
- 需要等待业务流程时，step 使用 `waitEvent`，业务在自然事件发生处调用 `notifyEvent()`。
- 涉及暂停、输入屏蔽、战斗限制、镜头控制的 step 必须声明 `locks`。
- `GuideModule` 不直接创建宿主 UI 或镜头表现，新增表现应放在 host adapter 或项目 action registry。

## 性能约束

- 空闲自动触发使用排序缓存和 event -> candidate flow 缓存，注册或注销 flow 时会失效。
- `triggerEvents` 为空的 flow 会成为通用候选，只应保留少量兜底流程。
- `when` 和 `completeWhen` 应为轻量同步判断，不做网络请求或重 IO。
- 长动作必须通过 host adapter 返回 Promise，让模块用快照校验处理取消和跳过。

## 测试要求

- 覆盖对象 key、重复 key 拒绝、配表注册、事件等待、action 执行、lock 释放、progress 跳过、失败清理、destroy 清理。
- 覆盖异步 `onStepStart`、`executeAction`、`onStepFinish`、`onFlowFinish` 的取消和重入。
- 覆盖 `triggerEvents` 候选收窄，避免配表规模上来后每次事件扫描全部 flow。
- 新增公开 API 时同步更新 JSDoc、API 文档、回归测试和导出检查。

## 大型项目成熟度

当前模块已经具备大型项目运行时核心能力。项目侧还应配套引导配置校验、调试面板、各引擎 host adapter helper 和服务器进度同步策略。
