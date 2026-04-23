---
feature: runtime-profiler-auto-instrumentation
created: 2026-04-23
status: active
---

## 设计说明

### 核心思路

新增 base 层 `fl-runtime-profiler-trace` 作为框架内部观测总线。业务模块只依赖 base 层 trace API，RuntimeProfilerModule 在初始化时注册为 sink。这样可以避免 `asset/ui/entity/network/procedure` 反向导入 diagnostics 模块造成循环依赖。

### 数据路径

1. 框架模块调用 `recordRuntimeProfilerTimelineEvent()` 或 `upsertRuntimeProfilerResourceAttribution()`。
2. base trace registry 遍历当前 sink。
3. RuntimeProfilerModule 作为 sink 写入已有 Timeline 和 Resource Attribution 缓冲。
4. Cocos/Godot/Unity 示例或商业项目通过 RuntimeProfilerModule 的 snapshot/query API 展示数据。

### 安全边界

- trace 分发必须吞掉 sink 异常，Profiler 不允许影响业务流程。
- trace API 不主动创建 RuntimeProfilerModule，避免引入启动顺序副作用。
- 未启用 Profiler 时 trace registry 为空，模块调用快速返回。

### 自动采集范围

- Asset：load/register/release/retain 和资源依赖归因。
- UI：open/load/close/freeze 生命周期。
- Entity：show/load/hide/attach/detach 生命周期。
- Procedure：initialize/start 生命周期。
- Network：channel create/destroy/connect/close/error/reconnect 生命周期。
- ObjectPool：pool create/destroy 生命周期。
