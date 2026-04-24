---
title: API 变更说明 - Runtime Profiler Control Plane 与 Trend Evidence
status: active
created: 2026-04-23
---

## 新增公开类型

- `RuntimeProfilerControlValue`
- `RuntimeProfilerControlItemType`
- `RuntimeProfilerControlItem`
- `RuntimeProfilerControlSnapshot`
- `RuntimeProfilerRuleTrendEvidence`

## 扩展公开类型

`RuntimeProfilerTrendSample` 新增字段：

- `resourceCount?: number`
- `resourceSizeBytes?: number`
- `resourceGpuMemoryBytes?: number`
- `activeUiCount?: number`
- `activeEntityCount?: number`
- `activeObjectPoolCount?: number`
- `networkIssueCount?: number`
- `diagnosticsIssueCount?: number`
- `warnLogCount?: number`
- `errorLogCount?: number`

`RuntimeProfilerRuleThresholdOptions` / `RuntimeProfilerRuleThresholds` 新增持续增长阈值：

- `warnSustainedMemoryGrowthBytes` / `errorSustainedMemoryGrowthBytes`
- `warnSustainedResourceGrowthCount` / `errorSustainedResourceGrowthCount`
- `warnSustainedResourceMemoryGrowthBytes` / `errorSustainedResourceMemoryGrowthBytes`
- `warnSustainedResourceGpuMemoryGrowthBytes` / `errorSustainedResourceGpuMemoryGrowthBytes`
- `warnSustainedActiveUiGrowthCount` / `errorSustainedActiveUiGrowthCount`
- `warnSustainedActiveEntityGrowthCount` / `errorSustainedActiveEntityGrowthCount`
- `warnSustainedActiveObjectPoolGrowthCount` / `errorSustainedActiveObjectPoolGrowthCount`

`RuntimeProfilerRuleResult` 新增：

- `trend?: RuntimeProfilerRuleTrendEvidence`

`RuntimeProfilerInspectorActionKind` 新增：

- `toggle`
- `configure`
- `remoteUpload`

## 新增公开方法

`RuntimeProfilerModule.captureControlSnapshot(): RuntimeProfilerControlSnapshot`

## 兼容性

- 新增字段均为可选字段，旧 UI 仍可只读 `entries` / `lines`。
- 新增方法不改变 `configureMonitor()`、`captureSnapshot()` 和 `captureInspectorSnapshot()` 的既有行为。
- 持续增长规则只增加 ruleResults，不改变原有单次增长规则 id。