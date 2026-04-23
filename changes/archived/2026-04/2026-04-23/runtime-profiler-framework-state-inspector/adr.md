---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
status: accepted
---

## ADR: Inspector 作为 Profiler 输出层而不是 UI 私有逻辑

## Context

Cocos 示例当前已经有调试 UI，但后续 Godot 示例也需要类似能力。如果每个引擎 UI 都直接解析 RuntimeDiagnostics 的原始 data，就会产生重复逻辑，也会把模块内部字段绑定到表现层。

## Decision

在 `RuntimeProfilerModule` 增加 Inspector Snapshot API。核心模块负责把 profiler 与 diagnostics 转成稳定 panel 协议，引擎示例负责渲染 panel。

## Consequences

- 调试界面可以跨引擎复用同一份展示数据。
- 原始 diagnostics snapshot 仍保留给高级工具使用。
- 未来新增平台专有指标时，只需要扩展 sampler/provider，再映射到 panel。