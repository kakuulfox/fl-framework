---
feature: cocos-template-home-onboarding-map
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-home-onboarding-map`
- Mode: `full`
- Affects: Cocos 示例首页运行态导航入口、配套接入说明文档和示例索引

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 首页主按钮仍然是 Guide 总览入口，没有破坏原有打开方式
- [x] 六个快捷入口覆盖启动、接入、UI/实体、资源、网络、验证六个接入关键点
- [x] 文档已同步，避免运行态 UI 和 README/指南出现口径不一致
- [x] 当前 change 没有修改 prefab、Guide 控制器、框架 core 或 adapter

## Findings

- [x] `template-home-ui-ctrl.ts` 新增 `uiEntity`、`assets`、`network` 三个章节入口，并保留 `startup`、`bootstrap`、`validation`
- [x] 首页 chip 布局从一行三项调整为两行六项，正文和 hint 高度已同步压缩，降低重叠风险
- [x] `README.md`、`STARTUP-FLOW.zh-CN.md`、`UI-FRAMEWORK-GUIDE.zh-CN.md`、`PROJECT-INTEGRATION.zh-CN.md`、`INTEGRATION-CHECKLIST.zh-CN.md` 和 `examples/SKILL.md` 已同步六项入口说明
- [x] 本次没有新增 prefab 依赖，符合“用现有框架 UI 流程演示接入”的边界

## Decision

- [x] 无需补充修改
- [x] 可以归档