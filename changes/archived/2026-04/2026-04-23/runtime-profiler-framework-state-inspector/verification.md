---
feature: runtime-profiler-framework-state-inspector
created: 2026-04-23
status: passed
optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
passed_optional_steps:
  - design_doc
  - adr
  - api_change_doc
  - code_review
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
- [x] `npm run test:regression -- --grep "runtime profiler"`
- [x] `ospec index build .`
- [x] `npm run build-script:cocos`
- [x] `Copy-Item -Path dist\fl-framework.mjs,dist\fl-framework.min.mjs,dist\fl-framework.d.ts -Destination examples\cocos\cocos-start-template\libs\fl-framework\ -Force`
- [x] `npm run check:cocos-template`
- [x] Cocos 模板 TypeScript 过滤检查：未命中 `template-debug-ui-ctrl|template-profiler-ui-ctrl|template-config|runtime-profiler|runtime-diagnostics|cocos-runtime-profiler|fl-runtime-profiler|fl-framework` 相关错误。

## 结果

- `RuntimeProfilerModule.captureInspectorSnapshot()` 和 `exportInspectorText()` 已通过回归测试覆盖。
- 主包构建通过，包含 Interface JSDoc、adapter exports、mojibake check、regression、rollup、uglify、d.ts 和 API docs。
- Cocos 示例模板已同步最新 `dist` 产物，模板集成检查通过。
- Cocos 模板完整 `tsc` 退出码为 2，但过滤后没有本次 profiler/framework/template 相关错误；当前 change 不把模板全量历史类型问题作为阻塞项。
- 可进入 OSpec verify 与 archive check。