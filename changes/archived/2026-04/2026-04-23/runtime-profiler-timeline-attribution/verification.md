---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
status: passed
optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
passed_optional_steps:
  - adr
  - api_change_doc
  - code_review
  - design_doc
---

## 验证记录

- [x] `npx tsc --noEmit --pretty false` 通过。
- [x] `npm run test:regression -- --grep "runtime profiler"` 通过；当前 runner 会执行完整 regression，新增 `runtime profiler captures timeline and resource attribution` 用例通过。
- [x] `npm run build-script:cocos` 通过，包含 `checkInterfaceJsDoc`、`checkAdapterExports`、`checkMojibake`、`buildJs`、`regressionTest`、`rollup`、`uglify`、`buildDts`、`docsApi`。
- [x] 已同步 `dist/fl-framework.mjs`、`dist/fl-framework.min.mjs`、`dist/fl-framework.d.ts` 到 Cocos 示例 `libs/fl-framework`。
- [x] Cocos 示例 TypeScript 相关过滤检查通过。
- [x] `npm run check:cocos-template` 通过。
- [x] `ospec index build .` 通过，`SKILL.index.json` 已刷新。

## 结果

- [x] RuntimeProfilerModule 已具备跨引擎 Timeline API：记录、查询、清空、快照摘要。
- [x] RuntimeProfilerModule 已具备跨引擎资源归因 API：upsert、remove、query、clear、快照摘要。
- [x] Cocos Debug Overlay 已消费新快照字段：总览展示 Timeline/Resources 摘要，资源页展示 Resource Attribution，日志页展示 Timeline Events。
- [x] ADR、API change、design 和 code review 记录已补齐。