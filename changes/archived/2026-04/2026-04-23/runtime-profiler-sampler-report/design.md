---
feature: runtime-profiler-sampler-report
created: 2026-04-23
status: active
---

## 设计说明

### MemorySampler 边界

`RuntimeProfilerModule` 保持框架核心聚合者角色，不直接读取 Cocos/Godot/Unity 原生 API。核心只提供 `IRuntimeProfilerMemorySampler` 扩展点，由 adapter 返回统一 `RuntimeMemorySnapshot` 字段。

默认内存采样仍由 `captureRuntimeMemorySnapshot()` 提供，负责浏览器 `performance.memory` 与 Node `process.memoryUsage`。adapter memory sampler 只补充宿主引擎数据，例如 Texture、Buffer、GPU、Native、Managed 或设备总内存。

### 聚合策略

- 先采集 render stats，再采集 memory stats。
- render sampler 中已有的 `textureMemoryBytes` 和 `bufferMemoryBytes` 会自动合并到 memory 快照，避免 Cocos 只能在 render 区看到显存。
- memory sampler 返回值覆盖或补充默认值，但不允许异常传播；异常会写入 `notes` 并保持默认快照可用。
- `usedMemoryBytes` 未提供时可由 JS heap/RSS 与 GPU memory 推导，便于 HUD 显示统一“已用内存”。

### 报告导出

`createReport()` 基于一次 `captureSnapshot()` 生成结构化报告，包含：健康状态、帧统计、渲染统计、内存统计、日志摘要、timeline 摘要、资源摘要、告警、最近日志和 top resources。`exportReportText()` 返回同一报告的纯文本，适合移动端复制、上传或写入本地文件。

### Cocos 接入

现有 `CocosRuntimeProfilerRenderSampler` 保持类名不变，新增 memory sampler 实现，继续读取 `cc.profiler.stats.textureMemory/bufferMemory` 和 `director.root.device.memoryStatus`。bootstrap 创建同一个 sampler 实例并注册到 render 与 memory 两个入口。