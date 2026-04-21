---
feature: cocos-template-standard-start-flow
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-standard-start-flow`
- Mode: `full`
- Affects: Cocos 示例工程的标准启动链路文档、首页说明文案、Guide `启动` 章节和示例索引

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 启动链路已经收成单独文档，而不是散落在多个入口里
- [x] 首页和说明页 `启动` 章节都指向同一条标准链路
- [x] 示例索引和 UI 框架说明文档已经挂载启动链路入口
- [x] 当前 change 没有混入新的运行时结构改造或视觉大改

## Findings

- [x] 新增了 `STARTUP-FLOW.zh-CN.md`，把 `FrameworkEntry.start() -> Splash -> Home -> Guide Overlay` 收成了独立可读文档
- [x] `README.md` 已把启动链路文档挂到配套文档列表，并在启动流程后增加“照抄入口”
- [x] `examples/SKILL.md` 已把启动链路文档纳入示例索引
- [x] `UI-FRAMEWORK-GUIDE.zh-CN.md` 已增加启动链路文档入口
- [x] 首页文案与说明页 `启动` 章节已对齐到同一份标准链路说明

## Decision

- [x] 无需补充修改
- [x] 可以归档
