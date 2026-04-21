---
name: cocos-template-standard-start-flow
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts
flags: []
---

## 背景

上一轮 change 已经把 Cocos 示例工程收成了真实可运行的 `Splash -> Home -> Guide Overlay` 闭环，也把说明页从“工具说明 / UI 演示”切回了“整个框架说明”。

但当前“标准起步流程”仍然分散在几个位置：

- `README.md` 里有一段启动步骤
- `template-home-ui-ctrl.ts` 首页文案里有一段摘要
- `template-guide-content.ts` 的 `启动` 章节里有一段框架说明

这会让项目接入方知道“能跑”，但不容易把它当成一份可以照抄的标准范例。现在需要把这条链路单独收成一份明确的启动文档，并把首页、README、说明页入口都统一指向它。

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

- 为 `examples/cocos/cocos-start-template` 增加一份独立的标准启动链路文档
- 把 `FrameworkEntry.start() -> Splash UI -> Home UI -> Guide Overlay` 明确成示例工程的 canonical 起步路径
- 让首页、README、说明页 `启动` 章节和示例索引都指向同一套链路说明
- 让项目接入方能直接知道应该先替换哪些配置、执行器和 UI，而不是去猜入口边界

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md`
- `examples/cocos/cocos-start-template/README.md`
- `examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts`
- `examples/SKILL.md`
- 本次 change 的执行文档

**不涉及：**
- 重新设计或重写 `FrameworkEntry` 的运行时职责
- 改动框架 core / adapter 公开契约
- 修改 Guide prefab 结构或追加新的复杂 UI 交互
- 再开一轮视觉精修

## 验收标准

- [ ] 新增独立的标准启动链路文档，能说明入口、bootstrap、Procedure、Splash、Home 和 Guide Overlay 的职责与替换点
- [ ] `README.md`、示例索引、首页文案和说明页 `启动` 章节都显式指向这份链路文档
- [ ] 首页继续作为框架 UI 接入范例，不退回到“静态介绍页”
- [ ] 说明页 `启动` 章节仍和当前真实启动链路一致，不出现和代码脱节的旧说明
