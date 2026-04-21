---
feature: framework-cocos-integration-audit
created: 2026-04-21
status: ready_to_archive
optional_steps:
  - code_review
  - design_doc
passed_optional_steps:
  - code_review
  - design_doc
---

## 自动验证

- [x] 检测设计已覆盖三层边界：框架本体 / Cocos adapter / 示例接入。
- [x] `npm run check:adapter`
- [x] `npm run test:regression`
- [x] 根框架构建或发布产物验证：`npm run build-script:cocos`
- [x] Cocos 示例接入静态检查 / 聚焦编译 / 编辑器日志检查：`npm run check:cocos-template`
- [x] `SKILL.index.json` 已重新生成：`node .ospec/tools/build-index-auto.cjs`
- [x] `ospec verify changes/active/framework-cocos-integration-audit`
- [x] `ospec archive changes/active/framework-cocos-integration-audit --check`

## 人工检查重点

- [x] `adapter/cocos` bootstrap options 与示例工程传参一致。
- [x] Cocos UI camera、UI group、freeze backend、asset helper、entity helper、network channel 初始化顺序合理。
- [x] `examples/cocos/cocos-start-template` 的 `framework-entry.ts` 没有绕过框架流程执行业务 UI。
- [x] `template-config.ts`、`template-bootstrap.json`、`import-map.json` 与发布产物一致。
- [x] `library/`、`temp/`、`node_modules/` 等生成产物未进入根仓库索引。

## 结果

- `npm run check:adapter` 通过。
- `npm run test:regression` 通过；输出中的 module init/destroy failure、no Canvas、重复 bootstrap / UI group 日志是负向回归用例的预期日志。
- `npm run build-script:cocos` 通过，覆盖 JSDoc、adapter export、mojibake、JS 构建、回归测试、rollup、uglify、d.ts 和 typedoc。
- `npm run check:cocos-template` 通过，确认示例工程本地包桥接、import-map、发布产物哈希、启动入口、Procedure、UI 注册、prefab 资源和生成目录忽略规则闭环。
- `ospec verify changes/active/framework-cocos-integration-audit` 通过。
- `ospec archive changes/active/framework-cocos-integration-audit --check` 初次执行时仅因本文件自检项未勾选被阻断；补齐记录后重新执行通过。
- 未发现阻塞继续 Cocos 示例接入的框架本体或 Cocos adapter 缺口。

## 残留风险

- 本次没有启动 Cocos Creator 编辑器进行人工预览，编辑器缓存与运行截图问题仍应在后续 UI 打磨 change 中单独验证。
- `build-script:cocos` 仍会输出 `@protobufjs/inquire` 使用 `eval` 的既有 rollup 警告，不是本次新增问题。
