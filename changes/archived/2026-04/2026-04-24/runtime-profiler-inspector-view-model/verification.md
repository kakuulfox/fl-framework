---
feature: runtime-profiler-inspector-view-model
created: 2026-04-24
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

## 验证结果

- [x] `npx tsc --noEmit --pretty false`
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Force dist\* examples\cocos\cocos-start-template\libs\fl-framework\`
- [x] `npm run check:cocos-template`
- [x] `ospec index build .`
- [x] `git diff --check`

## 验收对照

- [x] 核心层可从 `RuntimeProfilerInspectorSnapshot` 生成稳定 view model。
- [x] view model 支持 panel tab、搜索、warning/error 过滤、分页、换行、copy text、actions/visuals 透传。
- [x] `RuntimeProfilerModule.captureInspectorView()` 可直接返回 view model。
- [x] Cocos 示例在 inspector panel detail 渲染路径中消费核心 view model。
- [x] 新 API 从 diagnostics namespace 和顶层 Cocos entry 可导出。
- [x] TypeScript、regression、Cocos build/template check、OSpec verify/archive check 前置验证已通过。

## 说明

`npm run build-script:cocos` 的日志包含现有回归测试故意触发的失败路径 stack trace，以及 protobuf eval warning；构建最终 exit 0，属于既有预期输出。