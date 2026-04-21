---
name: cocos-template-start-replacement-playbook
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md
  - examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md
  - examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts
flags: []
---

## 背景

上一轮 change 已经把 Cocos 示例工程的标准启动链路单独沉淀成了 `STARTUP-FLOW.zh-CN.md`，解决了“框架是怎么启动起来的”这个问题。

但项目接入方下一步真正关心的不是链路说明本身，而是：

- 先改哪些文件
- 哪些文件先不要动
- 配置、执行器、UI 和 Procedure 应该按什么顺序替换

现有 `PROJECT-INTEGRATION.zh-CN.md` 和 `INTEGRATION-CHECKLIST.zh-CN.md` 提供了接入说明和验收项，但还缺一份明确的文件级替换手册。需要把“知道启动链路”进一步推进成“知道怎么按顺序动手改工程”。

## 项目上下文

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈: [docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联设计 / 计划文档：**
- default-entry-governance.zh-CN: [docs/design/default-entry-governance.zh-CN.md](../../../../../docs/design/default-entry-governance.zh-CN.md)
- commercial-ui-framework-spec.zh-CN: [docs/design/commercial-ui-framework-spec.zh-CN.md](../../../../../docs/design/commercial-ui-framework-spec.zh-CN.md)
- commercial-ui-runtime-protocol.zh-CN: [docs/design/commercial-ui-runtime-protocol.zh-CN.md](../../../../../docs/design/commercial-ui-runtime-protocol.zh-CN.md)

## 目标

- 新增一份独立的启动替换手册，把真实项目接入时的文件级替换顺序写清楚
- 把 `README.md`、标准启动链路文档、接入指南、验收清单和运行中的 Guide `启动` 章节统一串起来
- 让项目组能明确区分“先替换项目私有内容”和“暂时不要动框架边界”

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md`
- `examples/cocos/cocos-start-template/README.md`
- `examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md`
- `examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md`
- `examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts`
- `examples/SKILL.md`
- 本次 change 的执行文档

**不涉及：**
- 修改 prefab 结构或新增 UI 交互
- 修改 `FrameworkEntry` 的运行时职责
- 改动框架 core / adapter 公开接口
- 再开一轮视觉精修

## 验收标准

- [ ] 已新增独立的启动替换手册，并明确列出文件级替换顺序
- [ ] `README.md`、`STARTUP-FLOW.zh-CN.md`、`PROJECT-INTEGRATION.zh-CN.md`、`INTEGRATION-CHECKLIST.zh-CN.md` 已统一挂到这份手册
- [ ] 运行中的 Guide `启动` 章节已能指向启动替换手册
- [ ] 文档明确强调优先替换配置、执行器、业务 UI 和末端 Procedure，且明确列出暂时不要动的边界
