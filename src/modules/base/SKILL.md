---
name: base
title: "fl-framework base 模块"
tags: ["module", "base", "domain"]
---

# base 模块

> 层级：第 3 层（业务模块文档）
> 上层：[src/SKILL.md](../../SKILL.md)

## 模块概述

- **项目**：fl-framework
- **模块名**：base
- **路径**：src/base

## 主要职责

- 提供框架启动、模块调度、引用池、日志、单例和基础数据结构能力
- 承接多个业务模块共享的底层设施，而不是具体业务规则
- 统一暴露异步任务队列、基础变量模型与框架生命周期控制入口
- `FLLogger` 支持自定义 logger 与日志 sink 并存，方便 Runtime Profiler、移动端日志窗口或远程采样旁路读取日志

## API 文档

- [docs/api/module-base.md](../../../docs/api/module-base.md)

## 关键公开能力

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `ReferencePool`
- `FLLogger`
- `FLLogEntry`
- `IFLLogSink`
- `FLSingleton`
- `FLAsyncTaskQueue`
- `FLAsyncTask`
- `FLAsyncTaskBase`
- `TypeNamePair`
- `GenericVariable`

## 依赖关系

- 上游依赖：无，属于底层基础设施
- 同层协作：被 `asset`、`network`、`task`、`localization` 等模块共同依赖
- 下游影响：几乎所有模块初始化、更新、销毁与公共异常语义

## 测试要求

- 单元测试：覆盖 base 模块核心业务规则和边界分支
- 集成测试：模块调度顺序、异常聚合、引用池与日志替换链路
- 回归验证：基础设施导出面变化会影响多数业务模块

## 关联文档

- 项目模块地图：[../../../docs/project/module-map.md](../../../docs/project/module-map.md)
- API 总览：[../../../docs/project/api-overview.md](../../../docs/project/api-overview.md)
- 源码索引：[../../SKILL.md](../../SKILL.md)

## Runtime Profiler Trace Registry

- `src/base/fl-runtime-profiler-trace.ts` 提供跨模块追踪入口，用于在业务模块不知道 `RuntimeProfilerModule` 是否已安装时安全记录 timeline 与资源归因。
- `recordRuntimeProfilerTimelineEvent()`、`upsertRuntimeProfilerResourceAttribution()` 和 `removeRuntimeProfilerResourceAttribution()` 必须保持无副作用；未安装 profiler 或 sink 异常时不能影响正常运行链路。
- 新增框架级运行态可视化能力时，优先通过该 registry 写入诊断数据，避免 Cocos/Unity/Godot adapter 各自重复埋点。
