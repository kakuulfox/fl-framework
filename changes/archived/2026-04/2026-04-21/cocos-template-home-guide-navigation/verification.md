---
feature: cocos-template-home-guide-navigation
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-home-ui-ctrl.ts`
- [x] `README.md`、`STARTUP-FLOW.zh-CN.md`、`UI-FRAMEWORK-GUIDE.zh-CN.md`、`examples/SKILL.md` 已同步首页快捷入口说明

## 结果核验

- [x] 首页主按钮仍可打开 Guide 总览
- [x] 首页底部三个快捷入口可分别打开 Guide 的 `启动`、`接入`、`验证` 章节
- [x] 首页现在明确承担“运行中的接入导航页”职责，并与已归档的启动链路文档保持一致
- [x] 本次改动未引入新的 prefab 依赖，未修改 Guide prefab 结构，也未触碰框架 core / adapter

## 说明

- 本次 change 只收敛首页运行态导航入口，不新增第二套导航页实现。
- 本次未执行全量仓库 `build / lint / test`；当前 scope 的验证以索引重建、聚焦 TypeScript 解析和文档入口核对为准。

## 结果

- [x] 可以归档