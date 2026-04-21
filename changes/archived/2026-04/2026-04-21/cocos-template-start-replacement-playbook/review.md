---
feature: cocos-template-start-replacement-playbook
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-start-replacement-playbook`
- Mode: `full`
- Affects: Cocos 示例工程的启动替换手册、文档入口同步和 Guide `启动` 章节引用

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 已新增独立的文件级替换手册
- [x] 标准启动链路文档、接入指南、验收清单和示例索引已统一挂到这份手册
- [x] 运行中的 Guide `启动` 章节已能指向这份手册
- [x] 当前 change 没有混入新的运行时结构改造

## Findings

- [x] 新增了 `STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md`，把配置、执行器、UI 和 Procedure 的替换顺序收成了文件级手册
- [x] `README.md`、`STARTUP-FLOW.zh-CN.md`、`PROJECT-INTEGRATION.zh-CN.md`、`INTEGRATION-CHECKLIST.zh-CN.md` 已统一挂载手册入口
- [x] `examples/SKILL.md` 已把替换手册纳入示例索引
- [x] `template-guide-content.ts` 的 `启动` 章节已补充手册入口

## Decision

- [x] 无需补充修改
- [x] 可以归档
