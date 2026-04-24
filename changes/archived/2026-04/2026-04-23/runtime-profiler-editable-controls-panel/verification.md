---
feature: runtime-profiler-editable-controls-panel
created: 2026-04-23
status: passed
optional_steps:
  - code_review
passed_optional_steps:
  - code_review
---

## 自动验证

- [x] `npx tsc --noEmit --pretty false`
  - 结果：通过。
- [x] `npm run test:regression -- --grep "runtime profiler"`
  - 结果：通过，runtime profiler 相关回归全部通过。
- [x] `npm run build-script:cocos`
  - 结果：通过，包含 `checkMojibake`、rollup、d.ts 和 `docs/api` 生成。
- [x] 同步 `dist/*` 到 `examples/cocos/cocos-start-template/libs/fl-framework/*`
  - 结果：通过。
- [x] `npm run check:cocos-template`
  - 结果：通过，Cocos start template integration check passed。
- [x] `ospec index build .`
  - 结果：通过，`SKILL.index.json` 已刷新。
- [x] `ospec verify changes/active/runtime-profiler-editable-controls-panel`
  - 结果：通过。
- [x] `ospec archive changes/active/runtime-profiler-editable-controls-panel --check`
  - 结果：通过。

## 需求验收

- [x] controls panel 能显示控制项详情，并支持选中项切换。
- [x] 布尔项 / 数值项 / Reset 全部通过 `RuntimeProfilerModule.updateControlValue()` 生效。
- [x] diagnostics / examples 技能文档与索引已同步。

## 结果

- [x] 可以归档。