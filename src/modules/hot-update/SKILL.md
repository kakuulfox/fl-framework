---
name: hot-update
title: "fl-framework hot-update 模块"
tags: ["module", "hot-update", "runtime"]
---

# hot-update 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概览

- **项目**：fl-framework
- **模块名**：hot-update
- **路径**：src/hot-update

## 主要职责

- 定义跨引擎热更新协议，包括检查更新、预下载、激活、回滚、恢复下载和健康确认。
- 统一热更新状态、进度、版本槽、错误和版本信息模型。
- 通过 `HotUpdateReleaseGate` 表达服务端发布门控，区分预下载、激活、强制激活和回滚。
- 通过 `HotUpdateBackend` 抽象把引擎差异交给 adapter 实现，核心层不直接依赖 Cocos / Unity / Godot。

## API 文档

- [docs/api/module-hot-update.md](../../../docs/api/module-hot-update.md)

## 关键公开能力

- `hotUpdate.FLHotUpdateService`
- `hotUpdate.HotUpdateBackend`
- `hotUpdate.HotUpdateVersionStore`
- `hotUpdate.HotUpdateProgress`
- `hotUpdate.HotUpdateVersionInfo`
- `hotUpdate.HotUpdateActiveState`
- `hotUpdate.HotUpdateReleaseGate`
- `hotUpdate.HotUpdateReleaseGateResult`

## 依赖关系

- 上游依赖：`base` 异常与日志基础能力
- 同层协作：与 `asset` 的运行时资源加载职责分离，与 `diagnostics` 共享运行事件诊断入口
- 下游影响：Cocos / Unity / Godot adapter 的原生热更新后端、项目启动流程、热更新 UI 和 GM 工具

## Cocos 后端约束

- Cocos adapter 通过 `native.AssetsManager` 实现文件级增量下载。
- 启动前 search paths 必须由 `applyCocosHotUpdateSearchPaths()` 尽早应用，不能只放在 `bootstrapCocosFramework()` 之后。
- 预更新版本下载到 candidate / ready slot，不激活时不得污染 active search paths。
- 激活和回滚默认需要重启才能稳定覆盖脚本层。

## 测试要求

- 单元测试：版本槽切换、状态机、进度聚合、回滚和健康确认。
- 集成测试：Cocos native backend 的 check / download / failed assets retry / search paths 应用。
- 回归验证：Cocos profile 构建、导出面、README 示例和 OSpec 文档同步。

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- Cocos 适配器说明：[../../../adapter/cocos/README.md](../../../adapter/cocos/README.md)
