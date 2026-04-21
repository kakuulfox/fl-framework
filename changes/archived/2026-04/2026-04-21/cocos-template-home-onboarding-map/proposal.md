---
name: cocos-template-home-onboarding-map
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md
  - examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md
  - examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts
flags: []
---

## 背景

上一轮 change 已经把首页 chips 做成 Guide 章节快捷入口，但入口数量仍然偏少，只覆盖 `启动 / 接入 / 验证`。对第一次接入示例工程的项目方来说，真正需要顺手查看的还有 UI/实体、资源和网络三个关键模块。

如果这些入口仍然只能靠进入 Guide 后手动找左侧目录，首页作为“运行中的接入导航页”的价值还不够完整。

## 项目上下文

**关联文档：**
- [README.md](../../../../../examples/cocos/cocos-start-template/README.md)
- [STARTUP-FLOW.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [PROJECT-INTEGRATION.zh-CN.md](../../../../../examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md)
- [INTEGRATION-CHECKLIST.zh-CN.md](../../../../../examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md)
- [UI-FRAMEWORK-GUIDE.zh-CN.md](../../../../../examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md)

**关联运行时代码：**
- [template-home-ui-ctrl.ts](../../../../../examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts)
- [template-guide-content.ts](../../../../../examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts)

## 目标

- 让首页从“三个章节快捷入口”升级为“六项接入导航地图”
- 在运行态直接覆盖启动、接入、UI/实体、资源、网络和验证六个关键 Guide 章节
- 保持主按钮打开 Guide 总览，避免破坏已有用户心智
- 不改 prefab，不新增新的页面或第二套导航框架

## 范围

**涉及：**
- 首页控制器中的 chip 文案、点击处理和布局
- README、启动链路、UI 框架说明、项目接入指南、接入验收清单和示例索引
- `SKILL.index.json` 重建

**不涉及：**
- 修改 `template-home.prefab` 或 `template-guide.prefab`
- 修改 Guide 左侧章节结构
- 修改框架 core / adapter
- 新增外部文档打开能力

## 验收标准

- [ ] 首页主按钮仍打开 Guide 总览
- [ ] 首页六个快捷入口分别打开 Guide 的 `startup`、`bootstrap`、`uiEntity`、`assets`、`network`、`validation`
- [ ] 首页文案明确它是运行中的接入导航页
- [ ] 配套文档和示例索引都同步为六项接入导航
- [ ] 本次改动不引入新的 prefab 依赖
