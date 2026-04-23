---
feature: runtime-profiler-auto-instrumentation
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
- [x] `npm run build-script:cocos`
- [x] `npm run check:cocos-template`
- [x] Cocos 示例 TypeScript 过滤检查：未发现 `template-debug-ui-ctrl`、`template-profiler-ui-ctrl`、`template-config`、`runtime-profiler`、`runtime-diagnostics`、`cocos-runtime-profiler`、`fl-runtime-profiler` 相关错误。
- [x] `ospec index build .`
- [x] `ospec verify changes/active/runtime-profiler-auto-instrumentation`

## 结果

- [x] TypeScript 编译通过。
- [x] Runtime Profiler 回归用例通过，并覆盖 trace sink no-op、安全分发、timeline 写入、资源归因写入/移除和 asset 自动埋点。
- [x] Cocos 构建脚本通过，已同步 `dist` 产物到 `examples/cocos/cocos-start-template/libs/fl-framework/`。
- [x] OSpec 文档、模块 SKILL 和索引已同步。
- [x] 可以归档。