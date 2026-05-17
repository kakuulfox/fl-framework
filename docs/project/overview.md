---
name: project-overview
title: "fl-framework 项目概览"
tags: ["project", "overview", "bootstrap"]
---

# 项目概览

## 背景

`fl-framework` 是一套面向多引擎复用的 TypeScript 游戏框架核心。当前仓库目标不是绑定单一宿主，而是把通用能力沉淀在框架核心层，再通过适配器桥接到 Cocos、Unity、Godot 等具体引擎。

## 项目简介

当前仓库已经形成以下交付形态：

- 核心框架源码
- Cocos / Unity / Godot 适配层
- `gulp` 构建链路
- `typedoc` API 文档
- 回归测试与校验脚本
- Unity `puerts` 示例工程

面向项目组的最终消费方式不是源码路径，而是稳定的单入口导入：

```ts
import { xxx } from "fl-framework";
```

## 当前状态

- 当前默认发布入口仍以 Cocos profile 为主
- 构建 profile 决定最终产物导出面，但项目组源码导入方式仍应保持 `import { xxx } from "fl-framework"`
- Cocos 适配链路最完整，已具备资源加载、资源释放、UI、Entity、网络桥接与 bootstrap 闭环
- Unity / Godot 已具备适配器结构、资源释放后端与基础 bootstrap，但真实项目验证仍弱于 Cocos
- 网络层已支持 RPC `sequence` 主语义，并兼容旧项目 `rpcCallId`
- 资源管理已从“只加载”推进到“加载、持有、释放、诊断、历史保留”完整链路

## 当前目标

- 保持 OSpec 知识文档与真实仓库状态一致
- 继续收敛单入口公开导出面
- 补强 Unity / Godot 真实项目验证
- 继续发现并修复框架层 bug、编码问题与架构不一致点

## 推荐配套阅读

- [framework-handoff.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-handoff.zh-CN.md)
- [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
- [project-ai-handoff-entry.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-ai-handoff-entry.zh-CN.md)
- [hot-update-framework-design.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/hot-update-framework-design.zh-CN.md)
- [hot-update-integration-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/hot-update-integration-guide.zh-CN.md)
- [hot-update-commercial-readiness.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/hot-update-commercial-readiness.zh-CN.md)
