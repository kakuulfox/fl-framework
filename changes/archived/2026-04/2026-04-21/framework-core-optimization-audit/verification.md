---
feature: framework-core-optimization-audit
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

- [x] `npm run check:adapter`
- [x] `npm run test:regression`
- [x] `npm run check:cocos-template`
- [x] 必要构建或等效静态检查：`npm run build-script:release`
- [x] `SKILL.index.json` 已重新生成：`node .ospec/tools/build-index-auto.cjs`
- [x] `ospec verify changes/active/framework-core-optimization-audit`
- [x] `ospec archive changes/active/framework-core-optimization-audit --check`

## 审计覆盖

- [x] 架构/API 边界已审计。
- [x] 模块热点已审计。
- [x] 测试质量已审计。
- [x] 构建发布已审计。
- [x] 文档知识入口已审计。

## 结果

- `npm run build-script:release` 通过，覆盖 `core / unity / godot / all / cocos` 五个 profile，并恢复根 `dist` 到 Cocos。
- `npm run check:cocos-template` 通过，确认 release 后 Cocos 示例引用仍与根 `dist` 一致。
- `npm run check:adapter` 通过。
- `npm run test:regression` 通过。
- `npm pack --dry-run --json` 通过，发布包包含 README、`dist/fl-framework.mjs`、`dist/fl-framework.min.mjs`、`dist/fl-framework.d.ts`、`package.json`。
- 已产出框架本体优化审计文档，并将其纳入文档和根技能入口。
- `ospec verify changes/active/framework-core-optimization-audit` 通过。
- `ospec archive changes/active/framework-core-optimization-audit --check` 初次执行时仅因本文件自检项未勾选被阻断；补齐记录后重新执行通过。

## 残留风险

- 本轮只产出优化方向和低风险文档修正，没有直接拆分运行时代码。
- `build-script:release` 日志仍包含负向回归用例的预期异常栈，以及 `@protobufjs/inquire` 的既有 eval 警告。
- Unity / Godot / Cocos 业务项目级验证仍依赖后续真实项目输入。
