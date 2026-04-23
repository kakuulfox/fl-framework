---
name: runtime-profiler-sampler-report
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - adapter/cocos/diagnostics
  - adapter/cocos/bootstrap
  - tests/regression
flags:
  - public_api_change
  - cross_module
  - architecture_change
  - multi_file_change
---

## 背景

上一阶段已经把 RuntimeProfiler 从示例 UI 私有展示推进为框架级自动埋点能力，资源、UI、实体、流程、网络和对象池都能写入 timeline 与资源归因。当前仍有两个明显短板：

- 内存采样仍主要依赖 `performance.memory` 或 `process.memoryUsage`，缺少面向 Cocos / Godot / Unity adapter 的统一 memory sampler 扩展点。
- Profiler 快照虽然结构化，但移动端排障常需要“一键导出可读报告”，当前没有框架级报告文本接口，示例 UI 只能自行拼接。

这会影响后续商业项目和 Godot 接入，因为每个 adapter 如果各自拼 UI 和日志包，最终会产生多套不可复用的诊断语义。

## 目标

- 增加跨引擎 `IRuntimeProfilerMemorySampler`，允许 adapter 提供总内存、已用内存、GPU、Texture、Buffer、Audio、Native/Managed 等指标。
- 让 `RuntimeProfilerSnapshot.memory` 聚合默认 JS/Node 内存、引擎 memory sampler 和 render sampler 中已有的 GPU/Texture/Buffer 指标。
- 提供 `RuntimeProfilerModule.createReport()` 与 `exportReportText()`，把快照、健康状态、帧、渲染、内存、日志、timeline 和资源摘要导出为可读报告。
- Cocos adapter 接入 memory sampler，复用已有 `cc.profiler.stats` 与 `director.root.device.memoryStatus` 的 Texture/Buffer 数据。
- 补充回归测试、API 文档、模块 SKILL 和索引。

## 范围

**涉及：**
- `src/diagnostics/runtime-diagnostics-types.ts`
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`

**不涉及：**
- 不在本 change 中重做 Cocos profiler UI 视觉布局。
- 不在本 change 中实现远端上报、文件落盘或云端性能平台。
- 不承诺所有引擎原生指标在本 change 中齐全；Godot/Unity 的具体采样由后续 adapter change 接入同一接口。

## 验收标准

- [ ] RuntimeProfiler 支持注册/注销 memory sampler。
- [ ] 快照 memory 能包含 Texture、Buffer、GPU、总内存、已用内存等 adapter 指标。
- [ ] Cocos adapter 通过同一 sampler 暴露 Texture/Buffer/GPU 指标。
- [ ] `createReport()` 和 `exportReportText()` 可生成稳定的诊断报告文本。
- [ ] Profiler 未安装额外 sampler 时保持兼容，默认 JS/Node 内存采样仍可用。
- [ ] TypeScript、回归测试、Cocos 构建和 OSpec 校验通过。
