---
name: cocos-template-home-guide-navigation
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts
flags: []
---

## 背景

前两轮 change 已经把 Cocos 示例工程补成了标准启动链路和文件级替换手册，但首页当前仍然主要承担“说明文案展示”职责。

这会带来一个体验问题：用户看到首页后，仍然需要先打开 Guide，再自己去左侧目录找 `启动`、`接入`、`验证` 等章节。既然首页本身就是第一张业务落点 UI，就应该直接承担运行中的接入导航职责。

## 项目上下文

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈: [docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联文档：**
- [README.md](../../../../../examples/cocos/cocos-start-template/README.md)
- [STARTUP-FLOW.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [UI-FRAMEWORK-GUIDE.zh-CN.md](../../../../../examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md)

## 目标

- 让首页不只展示文案，而是提供可点击的 Guide 章节快捷入口
- 保持首页继续走框架 UI 模块和当前 prefab/controller 结构，不额外引入第二套导航页实现
- 让用户在运行态里可以直接跳到 `启动`、`接入`、`验证` 三个关键章节

## 范围

**涉及：**
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/README.md`
- `examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md`
- `examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md`
- `examples/SKILL.md`
- 本次 change 的执行文档

**不涉及：**
- 修改 Guide prefab 结构
- 新增新的首页 prefab 节点层级
- 修改框架 core / adapter
- 新增额外 UI 页面

## 验收标准

- [ ] 首页主按钮仍能打开 Guide 总览
- [ ] 首页底部三个快捷入口可直接打开 Guide 的 `启动`、`接入`、`验证` 章节
- [ ] 首页文案与相关文档已明确说明首页现在承担“运行中的接入导航页”职责
- [ ] 改动不引入新的 prefab 依赖或额外 UI 框架分支
