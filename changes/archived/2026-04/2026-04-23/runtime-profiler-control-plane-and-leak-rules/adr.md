---
title: ADR - Profiler 控制面板与持续增长规则留在核心 diagnostics 模块
status: accepted
created: 2026-04-23
---

## 决策

将 profiler 控制面板快照、趋势采样字段和持续增长规则放在 `src/diagnostics` 核心模块内，而不是放在 Cocos 示例 UI 或未来 Godot adapter 中。

## 原因

- 商业项目需要同一套运行态事实：Cocos、Godot、Unity UI 的差异只应该影响渲染，不应该影响规则定义。
- 泄漏/增长判断需要跨多次采样的历史窗口，放在 UI 层会导致每个引擎重复实现且结果不一致。
- 控制项和阈值是 profiler 的运行策略，属于 diagnostics 模块的公共协议。

## 后果

- 核心公开类型会继续扩展，但保持所有新字段可选，降低破坏性。
- Adapter 只负责尽量提供宿主指标；无法提供的字段保持空值。
- 示例 UI 变轻，未来 Godot 示例可以直接消费 `RuntimeProfilerInspectorSnapshot`。