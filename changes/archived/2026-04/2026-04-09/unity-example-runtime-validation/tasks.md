---
feature: unity-example-runtime-validation
created: 2026-04-08
optional_steps:
  - code_review
---

## 上下文引用

- Unity / Godot follow-up 计划：[docs/adapter-real-project-validation-follow-up-plan.zh-CN.md](../../../../../docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
- Unity `puerts` 示例接入方案：[docs/unity-puerts-demo-integration-plan.zh-CN.md](../../../../../docs/unity-puerts-demo-integration-plan.zh-CN.md)
- Unity 运行验证基线：[docs/unity-runtime-validation-baseline.zh-CN.md](../../../../../docs/unity-runtime-validation-baseline.zh-CN.md)
- Unity 验证报告模板：[docs/unity-runtime-validation-report-template.zh-CN.md](../../../../../docs/unity-runtime-validation-report-template.zh-CN.md)
- 验证缺口台账：[docs/framework-gap-backlog.zh-CN.md](../../../../../docs/framework-gap-backlog.zh-CN.md)
- 交接文档：[docs/framework-handoff.zh-CN.md](../../../../../docs/framework-handoff.zh-CN.md)

## 任务清单

- [x] 明确 change 范围，确定以仓库内 `examples/unity/puerts-start-template` 作为首轮验证底座
- [x] 补齐 proposal / tasks / state / verification / review，使 change 进入可执行状态
- [x] 收集本轮仓库侧可自动完成的验证证据
  - `ospec status .`
  - `ospec changes status .`
  - `npm run build-script:unity`
  - `examples/unity/puerts-start-template/Puer-Project` 下 `npm run build:ts`
- [x] 生成首份 Unity 示例运行验证报告
  - 允许把“仓库自动化通过”和“Unity Editor 运行态待补”拆开记录
- [x] 根据报告更新 `docs/framework-gap-backlog.zh-CN.md`
- [x] 根据报告更新 `docs/framework-handoff.zh-CN.md`
- [x] 更新 `verification.md`，记录已执行命令、结果和未完成项
- [x] 重新评估是否需要新增独立实现类 spec / plan
  - 只有当本轮验证暴露出真实框架缺陷或契约缺口时才新开
- [x] 完成 `code_review` 可选步骤并把结论同步到 `review.md`
- [x] 重新生成 `SKILL.index.json`（如果本轮最终有要求同步索引的文档变更）
