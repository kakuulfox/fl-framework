---
name: api-overview
title: "fl-framework API 总览"
tags: ["project", "api", "overview"]
---

# API 总览

## 对外 API 边界

当前框架面向项目组的目标导入方式是：

```ts
import { xxx } from "fl-framework";
```

这意味着：

- 项目侧不应依赖 `src/**` 或 `adapter/**` 的源码路径。
- 对外可见能力最终应收敛到构建入口与 `.d.ts`。
- 公开导出面需要与文档、示例、测试保持一致。

## 当前公开能力分组

### 框架基础

- `FLFrameworkLaunch`
- `FLLogger`
- `RuntimeProfilerModule`
- `RuntimeDiagnosticsModule`
- 基础异常、引用池、通用数据结构与工具能力

### 业务模块命名空间

- `asset`
- `ui`
- `Entity`
- `net`
- `http`
- `fsm`
- `procedure`
- `task`
- `taskInfra`
- `localization`
- `storage`
- `redDot`
- `guide`
- `hotUpdate`
- `diagnostics`
- `objectPool`
- `mvvm`
- `event`
- `helper`

### 导出治理说明

- `task` 当前仍是兼容保留的宽边界命名空间，同时暴露任务模块与基础异步设施。
- `taskInfra` 是新的基础设施别名命名空间，用于承载 `FLAsyncTaskQueue`、`TaskPool`、`ITaskAgent` 等底层能力。
- 新项目建议优先按语义使用：
  - `task`：业务任务模块
  - `taskInfra`：任务基础设施

### 默认入口与 Profile

- 默认根入口 `src/fl-framework.ts` 当前仍绑定 Cocos profile，这是兼容既有项目的现实策略。
- `profile` 是构建与发包概念，不是项目源码层的深路径导入概念。
- 项目侧仍应保持统一导入方式：

```ts
import { xxx } from "fl-framework";
```

- 真正决定导出组合的是构建阶段选择的 profile 产物，而不是让项目组改成导入 `src/entries/*`。

### 适配器公开能力

- `cocosAdapter`
- `unityAdapter`
- `godotAdapter`
- 各适配器的 bootstrap、helper、backend、driver、codec 等根导出能力

补充约束：

- `cocosAdapter / unityAdapter / godotAdapter` 都是函数型 facade。
- 这些聚合对象只负责承载可直接调用的桥接函数。
- 如果业务侧需要 `extends` 或 `new`，应直接从根入口导入对应类，而不是从 adapter 聚合对象上取构造器。

## API 文档目录

- 资源模块：`docs/api/module-asset.md`
- 基础模块：`docs/api/module-base.md`
- 实体模块：`docs/api/module-entity.md`
- 入口模块：`docs/api/module-entries.md`
- 事件模块：`docs/api/module-event.md`
- 状态机模块：`docs/api/module-fsm.md`
- 辅助模块：`docs/api/module-helper.md`
- HTTP 模块：`docs/api/module-http.md`
- 本地化模块：`docs/api/module-localization.md`
- 分级存储模块：`docs/api/module-storage.md`
- 红点模块：`docs/api/module-red-dot.md`
- 引导模块：`docs/api/module-guide.md`
- 热更新模块：`docs/api/module-hot-update.md`
- MVVM 模块：`docs/api/module-mvvm.md`
- 网络模块：`docs/api/module-network.md`
- 运行时诊断模块：`docs/runtime-diagnostics-debug-module.zh-CN.md`
- Runtime Profiler 与移动端日志控制台：`docs/runtime-profiler-mobile-console.zh-CN.md`
- 对象池模块：`docs/api/module-object-pool.md`
- 流程模块：`docs/api/module-procedure.md`
- 任务模块：`docs/api/module-task.md`
- UI 模块：`docs/api/module-ui.md`
- 工具模块：`docs/api/module-util.md`

## 当前维护重点

- 持续将源码内部实现与最终公开导出面解耦。
- 收敛适配器导出，避免把内部实现细节误暴露成长期契约。
- 继续把宽边界的 `task` 使用场景引导到语义更清晰的 `taskInfra`。
- 新增公开接口时同步补齐 JSDoc、回归测试与使用文档。

### Runtime Profiler Timeline / Resource Attribution

Runtime Profiler exposes cross-engine timeline and resource attribution APIs. Use `RuntimeProfilerModule.recordTimelineEvent()` for framework/module/adapter runtime events, and `upsertResourceAttribution()` for resource ownership, memory estimate and dependency reporting. Snapshots include `timeline`, `timelineSummary`, `resources` and `resourceSummary` for UI panels or remote diagnostics.
