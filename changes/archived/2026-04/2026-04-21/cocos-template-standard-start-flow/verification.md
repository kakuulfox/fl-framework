---
feature: cocos-template-standard-start-flow
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-home-ui-ctrl.ts`、`template-guide-content.ts`
- [x] `README.md`、`examples/SKILL.md`、`UI-FRAMEWORK-GUIDE.zh-CN.md` 已包含 `STARTUP-FLOW.zh-CN.md` 入口

## 结果核验

- [x] 已新增 `examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md`
- [x] 启动链路文档已覆盖入口、bootstrap、Procedure、Splash、Home 和 Guide Overlay
- [x] 首页文案已补充对启动链路文档的指向，并把首页 chips 调整为启动链路 / UI 注册 / 接入替换
- [x] 说明页 `启动` 章节已补充文档入口和真实项目替换建议
- [x] 示例索引与 UI 框架说明文档已挂载启动链路入口

## 说明

- 本次 change 只收敛标准启动链路文档和入口说明，不涉及新的 prefab 结构调整或运行时行为改造。
- 本次未执行全量仓库 `build / lint / test`；当前 scope 的实际验证以 `SKILL.index.json` 重建、聚焦 TypeScript 解析和入口链接检查为准。

## 结果

- [x] 可以归档
