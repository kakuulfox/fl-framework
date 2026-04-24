---
feature: runtime-profiler-inspector-view-model
created: 2026-04-24
status: passed
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## Review 结论

- [x] 公共 API 边界清晰：`createRuntimeProfilerInspectorView()` 消费已有 `RuntimeProfilerInspectorSnapshot`，不反向依赖 Cocos/Godot UI。
- [x] `RuntimeProfilerModule.captureInspectorView()` 只是便捷组合，未改变原有 snapshot/report/bundle 行为。
- [x] 过滤和搜索为纯函数逻辑，不修改原始 snapshot；返回的 panel、visual、entries、actions 均做浅拷贝/结构化拷贝，避免 UI 层误改核心快照。
- [x] 分页边界覆盖空 panel、缺失 panel、pageIndex 越界、pageSize/wrapColumn 取值钳制。
- [x] Cocos 示例只开始消费核心 view model，不重做预制体，不引入额外运行时风险。

## 设计边界

- View model 只负责跨引擎展示协议：tabs、entries、visuals、actions、filter/search hints、page lines、copy text。
- 核心不执行剪贴板、下载、上传、文件系统、HTTP 或窗口布局。
- Cocos/Godot adapter 后续只需要把 view model 画成各自控件，专业交互能力不再重复散落在示例 UI 脚本中。