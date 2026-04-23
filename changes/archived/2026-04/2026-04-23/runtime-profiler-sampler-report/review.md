---
feature: runtime-profiler-sampler-report
created: 2026-04-23
status: passed
---

## 评审范围

- MemorySampler 的跨引擎边界是否清晰。
- memory 快照聚合是否保持向后兼容。
- 报告导出是否避免强依赖 Cocos 示例 UI。
- Cocos adapter 接入是否不改变 bootstrap 行为。
- d.ts 打包是否能被 Cocos 模板消费。

## Findings

- 未发现阻断问题。

## Residual Risks

- Cocos GPU/Texture/Buffer 指标依赖 `cc.profiler.stats` 或 `director.root.device.memoryStatus`，不同 Creator 版本与平台可能暴露字段不同；当前实现按可用字段降级并在 snapshot notes 中标记来源。
- 浏览器 JS heap 仍依赖 `performance.memory`，移动端或非 Chromium 环境可能不可用；框架会回退为 adapter memory 或 unsupported。
- Cocos 模板完整 `tsc` 仍有非本次范围错误，已确认不匹配 profiler、debug、`fl-framework` 与框架接入关键文件。

## Decision

- 通过。该 change 可以进入归档。