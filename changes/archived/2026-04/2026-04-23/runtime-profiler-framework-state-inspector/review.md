---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
status: passed
---

## 评审范围

- Inspector API 是否保持跨引擎、无 UI 依赖。
- Panel 协议是否足够稳定，避免绑定 Cocos 示例。
- diagnostics section 转换是否能安全降级。
- 文本导出是否适合移动端反馈和日志窗口。

## Findings

- 未发现阻塞问题。

## Decision

- 通过。该 change 将 RuntimeProfiler 提升为框架级 Inspector 数据源，Cocos/Godot/Unity UI 可以消费统一 panel 协议，而不是各自解析内部 diagnostics snapshot。

## Residual Risks

- 各引擎的 CPU、GPU、显存、设备指标仍依赖 adapter sampler 能力；核心层只提供协议和聚合，不伪造宿主不可见数据。
- Cocos 示例模板全量 `tsc` 仍存在非本次 profiler/framework 相关的历史类型问题；本次只过滤验证相关入口。