---
feature: runtime-profiler-sampler-report
created: 2026-04-23
status: accepted
---

# ADR: RuntimeProfiler 增加独立 MemorySampler 与报告导出

## 决策

在 `RuntimeProfilerModule` 中增加独立的 `IRuntimeProfilerMemorySampler`，而不是继续把 Texture/Buffer/GPU 内存塞在 render sampler 或示例 UI 中。同时提供框架级报告导出 API。

## 原因

- 内存不是渲染的子集。商业项目排障需要 JS/脚本堆、Native、Managed、GPU、Texture、Buffer、Audio 等多维指标。
- Godot/Unity 的内存 API 与 Cocos 不同，必须通过统一 sampler 协议接入。
- 移动端运行时日志窗口需要可复制的诊断包，不能依赖每个示例 UI 自己拼接文本。

## 影响

- 新增公共 API，保持向后兼容。
- Cocos adapter 会注册 memory sampler。
- 后续 Godot adapter 只需要实现同一 sampler 即可复用 RuntimeProfiler 快照、报告和 UI。