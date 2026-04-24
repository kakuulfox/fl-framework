---
feature: runtime-profiler-control-plane-and-leak-rules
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

## 验证命令

- [x] `npx tsc --noEmit --pretty false`
  - 结果：通过。
- [x] `npm run test:regression -- --grep "runtime profiler"`
  - 结果：通过；覆盖 frame/log、timeline/resource attribution、memory sampler/report、inspector snapshot、control snapshot 和 sustained-growth rules。
- [x] `npm run docs:api`
  - 结果：通过；`docs/api` 已刷新，新增 control/trend 相关公开类型页面。
- [x] `npm run build-script:cocos`
  - 结果：通过；包含接口 JSDoc、adapter export、mojibake、回归测试、rollup、uglify、d.ts 和 typedoc。
- [x] `Copy-Item -Force dist/* examples/cocos/cocos-start-template/libs/fl-framework`
  - 结果：已同步 `fl-framework.mjs`、`fl-framework.min.mjs`、`fl-framework.d.ts` 到 Cocos 示例本地包桥接目录。
- [x] `npm run check:cocos-template`
  - 结果：通过。
- [x] `ospec index build .`
  - 结果：通过，`SKILL.index.json` 已重建。
- [x] `npx tsc -p examples/cocos/cocos-start-template/tsconfig.json --noEmit --pretty false` 过滤 `template-debug-ui-ctrl`
  - 结果：当前噪声里不再包含 `template-debug-ui-ctrl.ts` 报错。

## 验收对照

- [x] `RuntimeProfilerModule` 可输出 `controls` inspector panel，包含 monitor 开关、采样/刷新节奏、日志脱敏和规则阈值摘要。
- [x] `RuntimeProfilerTrendSample` 已覆盖内存、资源、UI、实体、对象池、问题计数和日志计数。
- [x] 规则结果可输出趋势证据，覆盖 memory / resources / ui / entity / object_pool 的 sustained growth。
- [x] `rules` panel 已带 detail/trend 文本和表格视图，Cocos 示例只消费 inspector panel 数据。
- [x] Cocos `template-debug` 已提供 `controls` 导航入口，可查看新的控制面板。
- [x] diagnostics 模块技能文档、移动端 profiler 文档、API 文档与最终实现一致。

## 备注

- 本轮未继续推进“导航完全动态消费 inspector panels”这一步；当前 Cocos 示例仍保留静态 topic 顺序，只补入 `controls` 入口，保证现有 UI 稳定。
- `examples/cocos/cocos-start-template/profiles/v2/packages/scene.json` 属于用户允许忽略的编辑器本地文件，不纳入本次变更。
- `build-script:cocos` 之后需要同步示例 `libs/fl-framework`，否则 `check:cocos-template` 会因桥接包漂移失败。

## 结果

- [x] 可以进入归档检查。