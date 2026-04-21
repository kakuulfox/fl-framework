---
feature: cocos-template-home-onboarding-map
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-home-ui-ctrl.ts`
- [x] 文档入口核对通过：`README.md`、`STARTUP-FLOW.zh-CN.md`、`UI-FRAMEWORK-GUIDE.zh-CN.md`、`PROJECT-INTEGRATION.zh-CN.md`、`INTEGRATION-CHECKLIST.zh-CN.md`、`examples/SKILL.md`

## 结果核验

- [x] 首页主按钮仍打开 Guide 总览
- [x] 首页六个快捷入口分别指向 `startup`、`bootstrap`、`uiEntity`、`assets`、`network`、`validation`
- [x] 首页文案已从“静态说明”收敛为“运行态接入导航”
- [x] 配套文档和示例索引已同步为六项接入导航
- [x] 本次改动未修改 prefab，未新增新的页面或第二套导航框架

## 说明

- 本次 change 聚焦首页运行态导航，不涉及 Guide 左侧章节结构调整。
- 本次未执行全量仓库 `build / lint / test`；当前 scope 的验证以索引重建、聚焦 TypeScript 解析和文档入口核对为准。

## 结果

- [x] 可以归档