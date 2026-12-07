---
name: project-overview
title: "fl-framework 项目概览"
tags: ["project", "overview", "bootstrap"]
---

# 项目概览

> 返回 [文档中心总导航](../README.md) · [仓库主 README](../../README.md)

## 1. 背景与定位

`fl-framework`（当前版本 `v1.5.0`）是一套面向商业游戏研发的**引擎无关纯 TypeScript 游戏运行时框架**。它将客户端通用的 18 个核心模块沉淀在开启 `strictNullChecks: true` 且 `0 eval / 0 Function` 的核心层，再通过 **5 套隔离构建 Profile + 6 个按需子包** 精确投递至 **Cocos Creator 3.8+**、**Godot 4 (GodotJS)**、**Unity (PuerTS)** 与 **微信/抖音/支付宝/快游戏**。

## 2. 交付形态

面向下游业务项目的标准消费方式是包入口与按需子路径，绝不直接耦合内部 `src/**` 路径：

```ts
import { FLFrameworkLaunch, ui, asset, event, timer, audio, StorageModule, ResilientStorageBackend } from "fl-framework";
import { DataTableModule } from "fl-framework/datatable";
import { protobuf } from "fl-framework/protobuf";
import { installMiniGameAdapters } from "fl-framework/minigame";
```

仓库完整交付物包括：
- 单文件构建产物（`.mjs` / `.min.mjs`）与支持打包器 `/*#__PURE__*/` 极致摇树的模块化目录（`esm/`）
- 5 套零全局类型污染的纯净 `.d.ts` 类型声明（`cocos` / `godot` / `unity` / `core` / `all`）
- 统一工程命令行工具 `fl-framework`（`create` 脚手架、`sync` 产物同步、`gen-table` 离线导表、`manifest` 热更清单打包）
- 三端商业启动模板（`examples/cocos`、`examples/godot`、`examples/unity`）
- 200+ 项回归测试、V8 热路径基准门禁与 TypeDoc HTML API 字典（`docs/api/index.html`）

## 3. 推荐配套阅读

- [架构总览与版本交接](../framework-handoff.zh-CN.md)
- [项目接入与使用指南](../project-usage-guide.zh-CN.md)
- [框架全模块 API 参考手册](../FL-Framework-Documentation.md)
- [多 Profile 构建指南](../build-profiles.zh-CN.md)
- [跨引擎热更新接入指南](../hot-update-integration-guide.zh-CN.md)
