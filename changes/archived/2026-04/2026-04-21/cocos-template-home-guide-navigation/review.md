---
feature: cocos-template-home-guide-navigation
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-home-guide-navigation`
- Mode: `full`
- Affects: 首页 Guide 入口交互、首页文案、示例索引和配套接入文档

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 首页仍通过框架 UI 模块打开 Guide，不引入第二套页面流转
- [x] 三个 chips 已从静态标签变成运行中的章节快捷入口
- [x] `README.md`、`STARTUP-FLOW.zh-CN.md`、`UI-FRAMEWORK-GUIDE.zh-CN.md`、`examples/SKILL.md` 已同步入口说明
- [x] 当前 change 没有扩散到 prefab 结构、Guide 控制器或框架 core / adapter

## Findings

- [x] `template-home-ui-ctrl.ts` 现在允许主按钮打开总览，底部三个 chips 分别打开 `startup` / `bootstrap` / `validation`
- [x] 首页正文和提示文案已明确“首页承担运行中的接入导航页职责”
- [x] 文档入口已补齐，接入方可以从首页运行态和配套文档两条路径找到相同导航语义
- [x] 这次改动保持在现有 home prefab/controller 范围内，没有引入新的 prefab 或额外 UI

## Decision

- [x] 无需补充修改
- [x] 可以归档