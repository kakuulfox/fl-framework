---
name: runtime-profiler-professional-ui-and-rules
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - tests/regression
  - src/modules/diagnostics
  - examples/cocos/cocos-start-template
flags:
  - public_api_change
  - ui_change
  - cross_module
  - architecture_change
  - multi_file_change
optional_steps:
  - design_doc
  - api_change_doc
  - code_review
---

## 背景

上一轮已经把 `RuntimeProfilerModule` 提升为框架级 Inspector 数据源，能输出跨引擎的 `RuntimeProfilerInspectorSnapshot`。但要接近 EasyPerformanceMonitor 这种专业运行时工具，还需要继续补齐两类能力：

1. 核心层需要可配置的采样/显示/上报开关和内置规则检测，避免每个 Cocos/Godot 商业项目重复写泄漏、慢帧、资源异常增长、日志异常等判断逻辑。
2. Cocos 示例 profiler UI 需要直接消费 Inspector panel 协议，形成标准范例，而不是继续在 UI 控制器里解析 profiler/diagnostics 的内部字段。

## 目标

- 在框架核心提供 `RuntimeProfilerMonitorOptions` 与规则检测结果，覆盖采样频率、面板刷新频率、release 开关、远程上报开关、日志保留量和常用阈值。
- 在 Inspector snapshot 中输出 `ruleResults` 和 `rules` 面板，能展示慢帧、日志错误、资源增长、对象池增长、UI 数量、实体数量、网络错误等问题。
- Cocos 示例 profiler 详情页改为直接读取 `captureInspectorSnapshot()` 的 panels，并按 panel 渲染详情。
- Cocos 示例 HUD 保持轻量右上角显示，并补充详情入口、关键指标和曲线/日志入口的稳定数据来源。
- 更新 diagnostics 模块说明、API 文档、回归测试和 Cocos 模板 dist。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-profiler-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/libs/fl-framework/*`
- `docs/api`

**不涉及：**
- 不在本轮接入 Godot 项目；只保证核心协议对 Godot adapter 友好。
- 不强行伪造 Cocos/Godot 原生 CPU/GPU frame breakdown；核心层只提供采样协议和规则判断。
- 不重做 Cocos prefab 视觉结构；本轮优先通过已有节点和脚本动态渲染，避免破坏已经可运行的示例 UI。

## 验收标准

- [ ] `RuntimeProfilerModule` 支持 profiler 监控配置，并能通过配置控制采样/面板/上报/规则阈值。
- [ ] Inspector snapshot 包含规则检测结果，并生成 `rules` panel。
- [ ] 规则检测至少覆盖慢帧、日志错误/警告、资源数量、资源 CPU/GPU 内存、对象池、UI、实体、网络和诊断 issue。
- [ ] Cocos profiler 详情页直接消费 `RuntimeProfilerInspectorPanel`，不再手写解析各 diagnostics section。
- [ ] Cocos HUD/详情页能展示关键指标、日志入口和 panel 详情，保持不遮挡主说明页。
- [ ] 回归测试覆盖配置、规则检测和 Inspector panel 输出。
- [ ] TypeScript、构建、Cocos 模板检查、OSpec verify 通过。
