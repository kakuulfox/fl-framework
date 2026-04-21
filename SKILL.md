---
name: fl-framework
title: fl-framework
tags: ["ospec", "project", "full"]
---

# fl-framework

> 层级：第 1 层（项目根文档）

## 项目概述

- **项目**：fl-framework
- **模式**：full
- **状态**：已完成 OSpec 初始化
- **简介**：引擎无关的 TypeScript 游戏框架核心，包含 Cocos、Unity、Godot 适配层、发布构建、API 文档与示例接入工程。

## 技术栈

- typescript
- nodejs
- gulp
- typedoc
- cocos
- unity
- godot
- puerts

## 项目架构

OSpec 已初始化协议壳与基础项目知识文档，后续可随着仓库演进逐步补充更细化的架构说明。

框架本体与 Cocos 启动模板的接入门禁为 `npm run check:cocos-template`，用于验证发布产物、import-map、本地包桥接、启动入口、Procedure、UI 配置和资源 prefab 是否闭环。

框架本体运行时排障以 `docs/runtime-diagnostics-debug-module.zh-CN.md` 和 `docs/runtime-diagnostics-playbook.zh-CN.md` 为最新入口，优先通过统一运行时快照观察框架状态、资源依赖、UI/Entity/Network 状态、对象池和内存采样。

## 目录导航

- 文档中心：[docs/SKILL.md](docs/SKILL.md)
- 运行时诊断模块：[docs/runtime-diagnostics-debug-module.zh-CN.md](docs/runtime-diagnostics-debug-module.zh-CN.md)
- 运行时排障闭环：[docs/runtime-diagnostics-playbook.zh-CN.md](docs/runtime-diagnostics-playbook.zh-CN.md)
- 框架优化审计：[docs/framework-core-optimization-audit-2026-04-21.zh-CN.md](docs/framework-core-optimization-audit-2026-04-21.zh-CN.md)
- 示例工程：[examples/SKILL.md](examples/SKILL.md)
- Cocos 接入审计：[docs/cocos-start-template-integration-audit.zh-CN.md](docs/cocos-start-template-integration-audit.zh-CN.md)
- 源码地图：[src/SKILL.md](src/SKILL.md)
- 测试入口：[tests/SKILL.md](tests/SKILL.md)
- AI 指南：[for-ai/ai-guide.md](for-ai/ai-guide.md)

## 插件阻断

- 开始推进 active change 前先读取 `.skillrc`。
- 如果项目启用了 Stitch，且当前 change 激活了 `stitch_design_review`，先检查 `changes/active/<change>/artifacts/stitch/approval.json`。
- 当 Stitch 审批缺失或状态不是 `approved` 时，视为 change 仍被阻断，先完成设计审核再继续。
