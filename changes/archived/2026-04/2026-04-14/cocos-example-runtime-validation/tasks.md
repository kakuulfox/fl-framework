---
feature: cocos-example-runtime-validation
created: 2026-04-14
optional_steps:
  - code_review
---

## 上下文引用

- 项目总览：[docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈：[docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- Cocos 真实项目验证基线：[docs/cocos-runtime-validation-baseline.zh-CN.md](../../../../../docs/cocos-runtime-validation-baseline.zh-CN.md)
- 商业级 UI 框架规格：[docs/design/commercial-ui-framework-spec.zh-CN.md](../../../../../docs/design/commercial-ui-framework-spec.zh-CN.md)
- Cocos 商业 UI 试行计划：[docs/design/commercial-ui-cocos-trial-plan.zh-CN.md](../../../../../docs/design/commercial-ui-cocos-trial-plan.zh-CN.md)
- 缺口台账：[docs/framework-gap-backlog.zh-CN.md](../../../../../docs/framework-gap-backlog.zh-CN.md)
- 接手文档：[docs/framework-handoff.zh-CN.md](../../../../../docs/framework-handoff.zh-CN.md)

## 任务清单

- [x] 明确本 change 范围，以 `examples/cocos/cocos-start-template` 作为 Cocos 示例工程验证底座
- [x] 补齐 `proposal / tasks / state / verification / review`，把 change 从模板推进到可执行状态
- [x] 重新收集本轮仓库侧可自动完成的验证证据
  - `ospec status .`
  - `ospec changes status .`
  - `npm run build-script:cocos`
  - `node examples/cocos/cocos-start-template/scripts/sync-framework-local-package.js`
- [x] 生成首份 Cocos 示例工程运行验证报告
- [x] 把“示例工程验证已完成、真实项目验证仍待继续”的结论回流到 `docs/framework-gap-backlog.zh-CN.md`
- [x] 把同一结论回流到 `docs/framework-handoff.zh-CN.md`
- [x] 完成 `code_review` 可选步骤，并在 `review.md` 中记录结论
- [x] 重建 `SKILL.index.json`
- [x] 运行 `ospec progress changes/active/cocos-example-runtime-validation`
- [x] 运行 `ospec verify changes/active/cocos-example-runtime-validation`
