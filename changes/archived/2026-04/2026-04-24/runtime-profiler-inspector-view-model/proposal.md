---
name: runtime-profiler-inspector-view-model
status: archived
created: 2026-04-24T00:00:00.000Z
affects:
  - src/diagnostics
  - src/fl-framework-core.ts
  - examples/cocos/cocos-start-template
  - tests/regression/index.ts
  - docs/runtime-profiler-mobile-console.zh-CN.md
  - src/modules/diagnostics/SKILL.md
flags:
  - public_api_change
  - cross_module
  - multi_file_change
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 背景

当前 Runtime Profiler 已经能采集性能、渲染、内存、日志、资源、流程、UI、实体、对象池和规则检测数据，也有 Cocos 示例面板。但示例 UI 里仍然直接维护了详情文本的过滤、搜索、换行和分页逻辑：

- Cocos 面板可以跑通，但 Godot 接入时会重复写同一套 Inspector 消费逻辑。
- 核心 `RuntimeProfilerInspectorSnapshot` 有 panels、visuals、actions，但缺少面向运行时 UI 的“视图模型”层。
- 专业 profiler 需要稳定支持搜索、过滤、分页、复制文本和移动端窄屏换行；这些应属于跨引擎协议，而不是某个示例 UI 的私有实现。

## 目标

- 新增跨引擎 `RuntimeProfilerInspectorView` API，把 `RuntimeProfilerInspectorSnapshot` 转换为 UI 可直接消费的 view model。
- 支持按 panel 选择、severity 过滤、searchText 搜索、字符宽度换行、分页、copy text、tabs、actions、entries、visuals、search/filter hints。
- 在 `RuntimeProfilerModule` 上提供 `captureInspectorView()` 便捷方法，业务或 adapter 可一行拿到可展示模型。
- Cocos 示例开始消费该核心 helper，后续 Godot profiler UI 可以复用同一层协议。
- 更新 diagnostics 文档、技能索引和回归测试。

## 范围

**涉及：**
- `src/diagnostics/runtime-profiler-inspector-view.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `src/diagnostics/index.ts`
- `src/fl-framework-core.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-debug-ui-ctrl.ts`
- `tests/regression/index.ts`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`

**不涉及：**
- 不重做 Cocos profiler 预制体结构。
- 不引入真实文件系统、HTTP 上传或浏览器下载实现；这些继续由 adapter/sink 承接。
- 不实现 Godot UI，本 change 只铺好 Godot 可复用的核心 view-model API。

## 验收标准

- [ ] 核心层可从 `RuntimeProfilerInspectorSnapshot` 生成稳定 view model。
- [ ] view model 支持 panel tab、搜索、warning/error 过滤、分页、换行、copy text、actions/visuals 透传。
- [ ] `RuntimeProfilerModule.captureInspectorView()` 可直接返回 view model。
- [ ] Cocos 示例至少在 inspector panel detail 渲染路径中消费核心 view model。
- [ ] 新 API 从 diagnostics namespace 和顶层 Cocos entry 可导出。
- [ ] TypeScript、regression、Cocos build/template check、OSpec verify/archive check 全部通过。
