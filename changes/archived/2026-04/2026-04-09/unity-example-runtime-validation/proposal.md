---
name: unity-example-runtime-validation
status: archived
created: 2026-04-08T00:00:00.000Z
affects:
  - examples/unity/puerts-start-template
  - adapter/unity
  - docs
flags:
  - multi_file_change
---

## 背景

当前仓库已经完成了 Unity 适配层的一轮结构收敛：

- 已具备 `bootstrapUnityFramework`
- 已具备 `UnityFrameworkDriver`
- Unity `puerts` 示例工程已经切到新的 driver/bootstrap 方案
- Unity profile 构建与示例 `build:ts` 链路可执行

但从 OSpec 视角看，仓库当前没有 active change，而从交付视角看，`GAP-001` 仍然没有被正式收成一轮可追溯的执行闭环。现在最合理的下一步不是继续发散做新能力，而是把现有 Unity 示例底座转化为第一轮“可回看、可追溯、可继续接手”的验证 change。

这个 change 的核心目标不是一次性宣称 Unity 适配器已经完全可用，而是：

1. 把仓库内现有 Unity 示例工程认定为首轮验证底座
2. 先收集当前环境下可自动完成的验证证据
3. 明确记录剩余必须在 Unity Editor / 场景运行态完成的检查项
4. 让后续维护者或新的 AI 能直接沿着这个 change 继续推进，而不是重新梳理上下文

## 项目上下文

**项目文档：**
- 项目总览：[docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈：[docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明：[docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图：[docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览：[docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联设计 / 计划文档：**
- Unity / Godot follow-up 计划：[docs/adapter-real-project-validation-follow-up-plan.zh-CN.md](../../../../../docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
- Unity `puerts` 示例接入方案：[docs/unity-puerts-demo-integration-plan.zh-CN.md](../../../../../docs/unity-puerts-demo-integration-plan.zh-CN.md)
- Unity 运行验证基线：[docs/unity-runtime-validation-baseline.zh-CN.md](../../../../../docs/unity-runtime-validation-baseline.zh-CN.md)
- Unity 验证报告模板：[docs/unity-runtime-validation-report-template.zh-CN.md](../../../../../docs/unity-runtime-validation-report-template.zh-CN.md)
- 验证缺口台账：[docs/framework-gap-backlog.zh-CN.md](../../../../../docs/framework-gap-backlog.zh-CN.md)
- 交接文档：[docs/framework-handoff.zh-CN.md](../../../../../docs/framework-handoff.zh-CN.md)

## 目标

- 产出一份以仓库内 Unity `puerts` 示例工程为对象的首轮验证记录
- 明确区分“仓库侧自动化已通过”与“Unity 运行态仍待人工/场景验证”的边界
- 更新缺口台账与 handoff，使当前状态不再停留在旧的 readiness 表述

## 范围

**涉及：**
- Unity 示例工程构建链路核对
- Unity profile 构建与 vendor 同步证据收集
- 首份 Unity 示例验证报告落盘
- 缺口台账与 handoff 的状态同步
- 当前 change 的 proposal / tasks / verification / review / state 对齐

**不涉及：**
- 新增 Unity loader 体系或正式 npm 包名运行时解析
- 新增复杂业务 UI、Entity、Network 演示逻辑
- 在本 change 内直接修改核心框架行为
- Godot 或 Cocos 的新一轮验证工作

## 验收标准

- [ ] `changes/active/unity-example-runtime-validation/` 下的执行文档完整且与当前实际工作一致
- [ ] 生成首份 Unity 示例验证报告，并明确写出已验证项、未验证项和阻塞项
- [ ] `framework-gap-backlog` 与 `framework-handoff` 已同步到本轮验证结论
