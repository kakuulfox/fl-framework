---
name: cocos-example-runtime-validation
status: archived
created: 2026-04-14T00:00:00.000Z
affects:
  - examples/cocos/cocos-start-template
  - adapter/cocos
  - docs
flags:
  - multi_file_change
---

## 背景

当前仓库已经把 Cocos 作为主验证链路，并且最近一轮实现已经补齐了以下关键能力：

- `bootstrapCocosFramework` 的 UI 根节点装配
- `uiCamera / autoCreateUICamera / uiCameraOptions`
- `getCocosFrameworkUICamera`
- 示例工程 `examples/cocos/cocos-start-template` 的分层 UI、快捷键入口和本地包同步脚本

但从 OSpec 和交付物治理视角看，这些进展还没有被收口成一条独立、可追溯的“Cocos 示例工程接入验证”变更。现状问题不是“功能没做”，而是：

- 缺一份明确把 `cocos-start-template` 定义为验证底座的 proposal
- 缺一份记录本轮仓库侧自动验证证据的报告
- 缺把本轮结论回流到 `framework-gap-backlog` 与 `framework-handoff` 的闭环

因此本 change 的目标不是宣称“Cocos 真实项目已经验证完成”，而是把仓库内的 Cocos 示例工程验证先正式收口，给后续真实项目验证提供干净边界。

## 项目上下文

**项目文档：**
- 项目总览：[docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈：[docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- API 总览：[docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联设计 / 计划文档：**
- Cocos 商业 UI 试行计划：[docs/design/commercial-ui-cocos-trial-plan.zh-CN.md](../../../../../docs/design/commercial-ui-cocos-trial-plan.zh-CN.md)
- 商业级 UI 框架规格：[docs/design/commercial-ui-framework-spec.zh-CN.md](../../../../../docs/design/commercial-ui-framework-spec.zh-CN.md)
- 商业 UI 运行时协议：[docs/design/commercial-ui-runtime-protocol.zh-CN.md](../../../../../docs/design/commercial-ui-runtime-protocol.zh-CN.md)
- Cocos 真实项目验证基线：[docs/cocos-runtime-validation-baseline.zh-CN.md](../../../../../docs/cocos-runtime-validation-baseline.zh-CN.md)
- 框架验证缺口台账：[docs/framework-gap-backlog.zh-CN.md](../../../../../docs/framework-gap-backlog.zh-CN.md)
- 接手文档：[docs/framework-handoff.zh-CN.md](../../../../../docs/framework-handoff.zh-CN.md)

## 目标

- 把 `examples/cocos/cocos-start-template` 明确定义为本轮 Cocos 示例工程接入验证底座
- 产出一份基于当前仓库证据的 Cocos 示例运行验证报告
- 把“示例工程已验证”和“真实项目仍待验证”的边界同步到 backlog 与 handoff

## 范围

**涉及：**
- `cocos-start-template` 的本地包同步链路验证
- Cocos profile 构建产物与示例工程依赖同步验证
- `uiCamera` 暴露能力、分层 UI 根节点和快捷键入口的静态/构建证据沉淀
- 本 change 的 `proposal / tasks / state / verification / review` 对齐
- 验证报告、缺口台账和交接文档回流

**不涉及：**
- 把本轮示例工程验证包装成“真实项目验证完成”
- 新增 Cocos 适配器运行时能力
- Unity / Godot 的本轮推进
- 引擎编辑器录屏、截图或人工交互压测自动化

## 验收标准

- [ ] `changes/active/cocos-example-runtime-validation/` 下的执行文档完整且与本轮实际工作一致
- [ ] 已生成首份 Cocos 示例工程运行验证报告，并明确写出已验证项、未覆盖项和结论边界
- [ ] `framework-gap-backlog` 与 `framework-handoff` 已同步本轮结论，不再把 Cocos 状态停留在“只有基线、没有实例化结果”
