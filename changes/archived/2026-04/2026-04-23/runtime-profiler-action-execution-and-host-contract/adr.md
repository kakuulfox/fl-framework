---
title: ADR - Runtime Profiler 动作执行与宿主接线留在 diagnostics 核心层
status: accepted
created: 2026-04-23
---

## 决策

将 runtime profiler 的动作执行入口和 unified host adapter contract 留在 `src/diagnostics` 核心层，而不是继续放在 Cocos 示例 UI 或各引擎 adapter 私有脚本里。

## 原因

- 调试 UI、远程诊断页、自动化脚本都需要执行同一套 profiler 动作，不能每个宿主各写一份按钮语义。
- Cocos 和后续 Godot 都要复用同一条 profiler 控制链路；宿主差异应只体现在采样和宿主扩展，不应体现在控制协议。
- `setRenderSampler()` / `setMemorySampler()` 已经证明“核心协议 + adapter 采样”模式可行，动作执行也应沿同样边界收敛。

## 后果

- `RuntimeProfilerModule` 对外增加 action execution API 和 host adapter contract，UI 层只消费协议。
- Cocos 示例会更像真实商业项目接线方式，为 Godot 接入留出相同入口。
- 旧 sampler 接口继续兼容，避免现有项目一次性重写全部 profiler 接线。
