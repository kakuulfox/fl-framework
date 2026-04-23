---
feature: runtime-profiler-sampler-report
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
- [x] `ospec index build .`
- [x] `ospec verify changes/active/runtime-profiler-sampler-report`

## 结果

- `npx tsc --noEmit --pretty false`：通过。
- `npm run test:regression -- --grep "runtime profiler"`：通过；当前 runner 会执行完整回归集，包含新增 memory sampler/report 用例。
- `npm run build-script:cocos`：通过，覆盖 JSDoc、adapter exports、乱码检查、回归、rollup、uglify、d.ts 和 API 文档生成。
- `npm run check:cocos-template`：通过。
- Cocos 模板 TypeScript 过滤检查：`fl-framework`、runtime profiler/debug、Cocos profiler sampler 和模板 UI 相关关键字无错误；命令本身仍返回退出码 2，属于模板其它非本次范围错误。
- `ospec index build .`：通过，已重建 `SKILL.index.json`。
- `ospec verify changes/active/runtime-profiler-sampler-report`：通过。

## 备注

- 构建日志中的 `LaunchThrowing*`、`profiler-warn`、`timeline-error`、重复 bootstrap、缺少 Canvas 等输出来自既有回归用例的预期异常路径。
- Rollup 仍提示 `@protobufjs/inquire` 使用 `eval`，为既有第三方依赖警告。
- 可以归档。
