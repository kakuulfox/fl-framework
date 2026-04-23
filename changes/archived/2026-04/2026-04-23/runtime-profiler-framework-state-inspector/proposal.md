---
name: runtime-profiler-framework-state-inspector
status: archived
created: 2026-04-23T00:00:00.000Z
affects:
  - src/diagnostics
  - tests/regression
  - src/modules/diagnostics
flags:
  - public_api_change
  - cross_module
  - architecture_change
  - multi_file_change
optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
---

## 背景

RuntimeProfiler 已经具备 FPS、渲染、内存、日志、Timeline 和资源归因能力，RuntimeDiagnostics 也能采集框架模块状态。但这些状态目前主要以原始 snapshot 暴露，Cocos 示例 UI 需要自行理解 UI、Entity、Procedure、Network、ObjectPool、Asset 等模块的数据结构。

这不利于后续 Godot 接入，也不利于移动端快速打开一个专业 profiler 面板查看项目状态。框架应提供一个统一的结构化 Inspector Snapshot，把性能指标、运行诊断、模块详情、问题和日志整理成可直接渲染的 panels。

## 目标

- 在框架核心层提供跨引擎 `RuntimeProfilerInspectorSnapshot`。
- Inspector panel 覆盖性能、内存、日志、资源、Timeline、Framework、Asset、UI、Procedure、Entity、Network、ObjectPool 与 Issues。
- Cocos / Godot / Unity 的调试界面可以直接消费 panel 数据，而不是重复解析模块内部 snapshot。
- 支持导出纯文本 Inspector 报告，便于移动端复制、上传或玩家反馈。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`

**不涉及：**
- 不重做 Cocos 预制体布局。
- 不引入平台原生 profiler SDK。
- 不改变已有 RuntimeDiagnostics provider 的原始 snapshot 格式。

## 验收标准

- [ ] `RuntimeProfilerModule` 提供 `captureInspectorSnapshot()` 与 `exportInspectorText()`。
- [ ] Inspector snapshot 至少包含 overview、performance、memory、resources、timeline、logs、issues 以及 diagnostics provider 对应 panels。
- [ ] Inspector panel 有统一 `id/title/severity/summary/entries/lines` 结构。
- [ ] 缺少 RuntimeDiagnosticsModule 或某个业务模块时不会抛错，panel 能降级展示。
- [ ] 回归测试覆盖 inspector panel、文本导出和 diagnostics section 映射。
- [ ] 构建、回归、JSDoc、OSpec verify 通过。
