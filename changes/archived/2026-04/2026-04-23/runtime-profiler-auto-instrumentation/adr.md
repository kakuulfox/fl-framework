---
feature: runtime-profiler-auto-instrumentation
created: 2026-04-23
status: accepted
---

## ADR: 使用 base trace registry 解耦 Profiler 采集

### 决策

在 base 层新增 RuntimeProfiler trace registry，而不是让各业务模块直接导入 RuntimeProfilerModule。

### 原因

- diagnostics 默认 provider 已经会读取 UI、Asset、Entity、Network、Procedure 等模块状态。
- 如果业务模块再直接导入 diagnostics，会增加循环依赖和启动顺序风险。
- base 层是框架公共基础层，适合承载轻量事件分发接口。

### 影响

- RuntimeProfilerModule 变成 trace sink 的一个实现。
- 后续 Godot/Unity adapter 或远端上报模块也可以注册自己的 sink。
- 公共 API 增加 trace helper，需要文档化并保持向后兼容。
