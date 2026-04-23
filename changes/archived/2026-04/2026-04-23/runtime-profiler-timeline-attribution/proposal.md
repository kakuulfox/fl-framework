---
name: runtime-profiler-timeline-attribution
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - examples/cocos/cocos-start-template
  - tests/regression
  - docs
flags:
  - public_api_change
  - cross_module
  - architecture_change
---

## 背景

当前 RuntimeProfiler 已能展示 FPS、Frame、渲染统计、内存趋势和日志摘要，但仍偏“指标面板”。要向专业级运行诊断工具演进，必须把 Timeline、资源归因和日志查询做成框架通用能力，而不是绑定 Cocos 示例 UI。

跨引擎目标要求核心模块只定义统一协议和缓冲/查询能力：Cocos、Unity、Godot adapter 或业务模块通过同一 API 上报运行事件、资源归属和依赖信息，Profiler UI 只消费快照。

## 目标

- 在 RuntimeProfilerModule 中提供跨引擎 Timeline 事件缓冲与查询能力。
- 在 RuntimeProfilerModule 中提供资源归因记录能力，支持资源所有者、字节规模、依赖关系和标签。
- 将 Timeline 与资源归因纳入 RuntimeProfilerSnapshot，供 Cocos/Unity/Godot 的调试 UI 统一展示。
- 保持当前 Cocos 示例可继续运行，不把 Cocos 专有逻辑写进核心 Profiler。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `tests/regression/index.ts`
- Runtime Profiler 文档和 diagnostics 模块说明

**不涉及：**
- 本轮不强制给所有 UI/Asset/Network 模块插桩。
- 本轮不做完整可视化依赖图 UI。
- 本轮不做平台原生 CPU/GPU profiler 深接入。

## 验收标准

- [x] RuntimeProfilerModule 支持记录、查询、清空 Timeline 事件。
- [x] RuntimeProfilerModule 支持 upsert/remove/clear 资源归因记录。
- [x] RuntimeProfilerSnapshot 返回 timeline、timelineSummary、resources、resourceSummary。
- [x] 日志 warn/error 可作为 Timeline 事件进入通用事件流。
- [x] 回归测试覆盖 Timeline trimming/filtering、资源归因汇总和快照输出。
- [x] TypeScript、回归测试和 Cocos 示例集成检查通过。
