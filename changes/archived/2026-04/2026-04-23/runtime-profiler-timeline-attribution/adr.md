---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
---

# ADR: RuntimeProfiler 采用核心协议承载 Timeline 与资源归因

## 决策

Timeline 与资源归因放入 `RuntimeProfilerModule` 核心协议，而不是放在 Cocos Debug Overlay 或具体引擎 adapter 中。

## 原因

- Cocos、Unity、Godot 需要共享同一套运行诊断模型。
- UI 层只应消费 snapshot，不应成为数据源或规则来源。
- 资源归因和事件时间线需要长期积累，适合放在框架模块的 ring buffer / map 中。

## 影响

- `RuntimeProfilerSnapshot` 增加 `timeline`、`timelineSummary`、`resources`、`resourceSummary`。
- adapter 和业务模块后续可以逐步插桩，不需要改变 UI 协议。
- 当前资源大小仍由 adapter 或业务模块上报，核心不尝试猜测真实占用。