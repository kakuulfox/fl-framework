---
name: asset
title: "fl-framework asset 模块"
tags: ["module", "asset", "domain"]
---

# asset 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：asset
- **路径**：src/asset

## 主要职责

- 提供统一资源加载、缓存、持有、释放与调试能力
- 承接 bundle 策略、scope/lease 生命周期和运行时资源 ownership
- 向适配器层暴露 release backend、节点绑定、派生资源注册等扩展点

## API 文档

- [docs/api/module-asset.md](../../../docs/api/module-asset.md)

## 关键公开能力

- `FLAssetModule`
- `IFLAssetModule`
- `IAssetReleaseBackend`
- `IAssetScope`
- `IAssetLease`
- `IBundleRecordInfo`
- `IAssetRecordInfo`
- `IAssetDiagnosticsSnapshot`
- `FLBundleReleasePolicy`
- 资源句柄与资源状态枚举

## 依赖关系

- 上游依赖：`base`、引用池、通用异常与数据结构
- 同层协作：与 `ui`、`entity`、适配器 asset helper / release backend 协同
- 下游影响：UI、Entity、适配器 bootstrap、资源诊断与真实项目排障链路

## 测试要求

- 单元测试：覆盖 asset 模块核心业务规则和边界分支
- 集成测试：覆盖与 `ui`、`entity`、适配器 release backend 的交互路径
- 回归验证：重点覆盖 bundle policy、idle sweep、scope dispose、diagnostics retention

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 资源释放方案：[../../../docs/asset-release-spec.zh-CN.md](../../../docs/asset-release-spec.zh-CN.md)
- 资源释放实施计划：[../../../docs/asset-release-implementation-plan.zh-CN.md](../../../docs/asset-release-implementation-plan.zh-CN.md)

## Runtime Profiler 自动埋点

- `FLAssetModule` 在运行时资源注册、加载缓存、retain/release、bundle 释放和记录清理时自动写入 profiler timeline。
- 资源仍被缓存或持有时应通过资源归因暴露 owner、kind、key、refCount、scope 与 bundle 信息；释放后需要移除归因，避免诊断面板显示已失效资源。
- adapter 若能获得贴图、buffer、GPU 或宿主资源大小，应通过 diagnostics/provider 或 resource attribution 补充内存估算。
