---
feature: runtime-profiler-action-execution-and-host-contract
created: 2026-04-23
status: passed
optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
passed_optional_steps:
  - adr
  - design_doc
  - api_change_doc
  - code_review
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
  - 结果：通过。
- [x] `npm run test:regression -- --grep "runtime profiler"`
  - 结果：通过，新增 `runtime profiler executes inspector actions and host adapter contract`。
- [x] `npm run docs:api`
  - 结果：通过，生成新的 action execution / host adapter API 页面。
- [x] `npm run build-script:cocos`
  - 结果：通过，包含 JSDoc 校验、regression、rollup、uglify、d.ts 与 docsApi。
- [x] 同步 `dist/*` 到 `examples/cocos/cocos-start-template/libs/fl-framework/*`
  - 结果：通过。
- [x] `npm run check:cocos-template`
  - 结果：通过，Cocos start template integration check passed。
- [x] `ospec index build .`
  - 结果：通过，`SKILL.index.json` 已刷新。
- [x] `ospec verify changes/active/runtime-profiler-action-execution-and-host-contract`
  - 结果：通过。
- [x] `ospec archive changes/active/runtime-profiler-action-execution-and-host-contract --check`
  - 结果：通过。

## 需求验收

- [x] 核心模块能执行 controls / panel actions 的核心动作。
- [x] unified host adapter 已接入 Cocos bootstrap，且旧 sampler 兼容。
- [x] `template-debug` 已通过核心 action execution 执行动作。
- [x] 回归测试覆盖 action execution 与 host adapter 行为。

## 结果

- [x] 可以归档
