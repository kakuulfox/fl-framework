---
title: ADR - Runtime Profiler Inspector Visual Protocol
status: accepted
created: 2026-04-23
---

## 决策

将专业 profiler 的图表、资源依赖图、日志列表、分页/搜索/过滤提示放入核心 `RuntimeProfilerInspectorSnapshot` 协议，而不是只在 Cocos 示例 UI 内部实现。

## 原因

- fl-framework 的目标是跨引擎商业游戏框架，Cocos、Godot、Unity 都应消费同一份运行态数据。
- EasyPerformanceMonitor 类工具的价值不只是 HUD，而是可复用的数据协议、采样策略和问题定位视图。
- 如果图表和资源依赖只写在 Cocos UI 脚本中，Godot 接入时会重复实现同一套聚合逻辑，并导致口径不一致。

## 取舍

- 核心只输出可视化数据和展示意图，不绑定任何引擎 UI 组件、颜色系统或输入系统。
- UI 层仍负责具体绘制、点击、分页和平台剪贴板适配。
- 采不到的宿主指标通过 `supported=false` 或 notes 表达，不用估算伪装专业性。

## 后续

- Godot adapter 接入时复用同一 `RuntimeProfilerInspectorVisual` 协议，只补 Godot sampler 和 Godot UI 渲染层。
- 后续可在不破坏现有 panel 的前提下增加远程上报 writer、平台电量/温度 sampler、CPU/GPU frame breakdown sampler。
