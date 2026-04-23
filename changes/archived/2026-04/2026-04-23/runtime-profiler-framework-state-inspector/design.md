---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
---

## 设计

新增 Inspector 层位于 RuntimeProfilerModule 内部，职责是把已有 profiler snapshot 和 RuntimeDiagnostics snapshot 转换成 UI 友好的 panel 数据。

数据流：

1. `captureInspectorSnapshot(options)` 强制采集 profiler snapshot，并默认打开 diagnostics。
2. profiler snapshot 提供 frame/render/memory/log/timeline/resource/health。
3. diagnostics snapshot 提供 framework、asset、ui、procedure、entity、network、objectPool 等 section。
4. Inspector builder 生成稳定 panel 列表。
5. UI 层只需要读取 `panels`，按 `entries` 展示关键指标，按 `lines` 展示详情。

## Panel 结构

- `id`：稳定面板 id。
- `title`：显示标题。
- `severity`：ok / warning / error。
- `summary`：一行摘要。
- `entries`：关键指标列表。
- `lines`：详情文本行。
- `source`：数据来源，可指向 profiler、diagnostics 或 provider id。
- `issueCount` / `alertCount`：面板关联问题数量。

## 降级策略

- 缺少 diagnostics 时仍输出 profiler panels。
- diagnostics section data 为未知结构时输出 metrics 和 compact JSON 预览。
- 单个 panel 构建失败不应影响其它 panel。