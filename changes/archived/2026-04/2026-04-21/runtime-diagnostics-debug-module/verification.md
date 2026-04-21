---
feature: runtime-diagnostics-debug-module
created: 2026-04-21
status: ready_to_archive
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
passed_optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 自动验证

- [x] `npm run check:jsdoc`：通过。
- [x] `npm run test:regression`：通过。
- [x] `npm run build-script:core`：通过。
- [x] `npm run build-script:cocos`：通过。
- [x] `npm run check:cocos-template`：通过。
- [x] `SKILL.index.json` 已重新生成。
- [x] `ospec verify ./changes/active/runtime-diagnostics-debug-module`：通过。

## 需求验收

- [x] `FLFrameworkLaunch.tryGetModule()` 不创建模块。
- [x] `RuntimeDiagnosticsModule` 默认采集不创建 Asset / UI / Entity / Network / ObjectPool 模块。
- [x] 已创建模块能输出对应诊断 section。
- [x] Provider 抛错时生成 `RuntimeDiagnosticsIssue`。
- [x] UI / Entity / Network / ObjectPool 新增公共诊断快照接口。
- [x] 文档说明玩家可视化调试面板如何消费快照。

## 结果

- [x] 可以归档。

