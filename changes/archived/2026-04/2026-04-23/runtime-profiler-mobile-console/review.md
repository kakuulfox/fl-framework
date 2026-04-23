---
feature: runtime-profiler-mobile-console
created: 2026-04-21
status: reviewed
---

## 评审范围

- Change: `runtime-profiler-mobile-console`
- Mode: `full`
- Affects: `src/base`, `src/diagnostics`, `adapter/cocos`, `examples/cocos/cocos-start-template`, `tests/regression`, `docs`, `SKILL.index.json`

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围。
- [x] 关联模块技能已同步。
- [x] API / 设计 / 计划文档已更新。
- [x] 验证项覆盖日志 sink、Profiler 帧采样、Cocos 模板接入和 Cocos profile 构建。
- [x] 已记录残余风险。

## Findings

- [x] 未发现阻塞归档的问题。

## 残余风险

- CPU、GPU、显存、设备温度等宿主特有指标未在本 change 内实现；设计文档和用户文档已明确由 adapter/provider 扩展。
- Cocos 示例 UI 的实际移动端触控体验未在本轮手动跑编辑器/真机验证；当前覆盖为脚本、配置、构建和回归层验证。

## Decision

- [x] 可以进入验证 / 归档流程。