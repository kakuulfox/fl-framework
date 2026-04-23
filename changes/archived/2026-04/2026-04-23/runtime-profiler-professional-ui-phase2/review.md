---
title: Review - runtime-profiler-professional-ui-phase2
status: reviewed
updated: 2026-04-23
---

## 审查结论

未发现阻断性问题。

## 审查范围

- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `adapter/cocos/diagnostics/cocos-runtime-profiler-sampler.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `tests/regression/index.ts`
- `src/modules/diagnostics/SKILL.md`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `docs/api` 生成产物
- `examples/cocos/cocos-start-template/libs/fl-framework` 同步产物

## 重点检查

- 公共 API 兼容性：新增 `visuals/actions/filterHints/searchHints` 均为可选字段，旧 UI 继续只消费 `entries/lines` 不会破坏。
- 核心与引擎边界：核心只输出图表/资源图/日志列表数据，不依赖 Cocos UI 或 Cocos 类型。
- Cocos adapter：新增 node count 通过 scene tree 采样，Material/Shader/CPU/GPU frame 仅在 profiler stats 暴露时输出，不伪造。
- 日志安全：继续使用 RuntimeProfilerModule 的脱敏日志缓冲，导出报告来自 `exportInspectorText()`。
- UI 风险：Cocos 示例按钮、图形和文本都由现有 `template-debug` 控制器动态生成，不修改 prefab 结构，降低预制体损坏风险。

## 剩余风险

- Cocos Creator 不同版本公开的 `profiler.stats` key 不完全一致，新增 Batch/Material/Shader/GPU frame 字段可能为空；这是预期行为。
- 示例中的搜索是预设 hint 轮换，不是完整输入框；移动端安全且跨平台，但后续商业 UI 可替换成真正输入组件。
- 资源图当前是轻量拓扑图，不是完整交互式 graph inspector；后续可加节点详情、展开/收起和远程导出。
