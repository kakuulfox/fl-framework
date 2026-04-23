---
name: runtime-profiler-auto-instrumentation
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/base
  - src/diagnostics
  - src/asset
  - src/ui
  - src/entity
  - src/procedure
  - src/network
  - src/object-pool
flags:
  - public_api_change
  - cross_module
  - architecture_change
  - multi_file_change
---

## 背景

当前 RuntimeProfiler 已经具备 FPS、帧耗时、渲染、内存、日志、Timeline 和资源归因能力，但很多框架运行事件仍依赖示例层或人工调用。对于后续 Cocos、Godot 和商业项目接入，Profiler 应该成为框架通用运行态观测能力，而不是某个示例工程的 UI 面板。

## 目标

- 提供低耦合的运行时 Profiler trace 入口，让业务模块不直接依赖 diagnostics 模块。
- RuntimeProfilerModule 启动后自动接收框架模块产生的 Timeline 与资源归因事件。
- 自动覆盖资源、UI、实体、流程、网络和对象池的关键生命周期事件。
- 保持 Profiler 未启用时业务模块无硬依赖、无异常传播、低开销。

## 范围

**涉及：**
- base 层新增跨模块 trace sink 注册与分发 API。
- diagnostics 层 RuntimeProfilerModule 注册为 trace sink。
- asset/ui/entity/procedure/network/object-pool 模块补充自动采集点。
- 文档、模块 SKILL、索引和验证记录同步。

**不涉及：**
- 不在本 change 中重做 Cocos Profiler UI 视觉。
- 不在本 change 中实现远端上报、持久化日志或云端性能平台。
- 不在本 change 中承诺所有引擎原生指标一致，Godot/Unity 仍由后续 adapter 补齐渲染和设备采样。

## 验收标准

- [ ] RuntimeProfilerModule 初始化后可通过 base trace API 接收 Timeline 和资源归因事件。
- [ ] 资源加载/注册/释放会自动写入资源归因和 Timeline。
- [ ] UI、实体、流程、网络、对象池关键生命周期会自动写入 Timeline。
- [ ] Profiler 未启用时，模块调用 trace API 不抛错、不改变业务行为。
- [ ] TypeScript 编译、回归测试和 OSpec 校验通过。
