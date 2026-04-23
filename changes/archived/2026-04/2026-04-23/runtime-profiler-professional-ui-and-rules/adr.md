---
feature: runtime-profiler-professional-ui-and-rules
created: 2026-04-23
status: accepted
---

## ADR: Profiler 专业能力放在核心 Inspector 协议而不是 Cocos UI 私有逻辑

## Context

商业项目需要在 Cocos 和后续 Godot 中查看性能、日志、资源、UI、实体、网络、对象池和内存问题。如果这些规则写在 Cocos 示例 UI 中，Godot 和真实项目会重复实现，并且难以保证诊断口径一致。

## Decision

把 monitor 配置、日志隐私、规则检测和 Inspector panel 输出放在 `RuntimeProfilerModule`。引擎 adapter 只负责补充真实可见的 render/memory/provider 指标；Cocos 示例 UI 只渲染 `RuntimeProfilerInspectorSnapshot.panels`，曲线页保留本地绘制。

## Consequences

- Cocos、Godot 和商业项目可以复用同一套 profiler 数据协议。
- 规则阈值和日志隐私策略成为框架级配置，而不是 UI 私有状态。
- 原生 CPU/GPU frame breakdown、shader/material/batch 细分仍由各引擎 adapter 后续补充，核心层不伪造不可见数据。
