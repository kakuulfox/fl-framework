---
feature: cocos-template-start-replacement-playbook
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-guide-content.ts`
- [x] `examples/SKILL.md`、`README.md`、`STARTUP-FLOW.zh-CN.md`、`PROJECT-INTEGRATION.zh-CN.md`、`INTEGRATION-CHECKLIST.zh-CN.md` 已包含 `STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md` 入口
- [x] `template-guide-content.ts` 已包含 `STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md` 引用

## 结果核验

- [x] 已新增 `STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md`
- [x] 手册已明确列出配置、执行器、UI、Procedure 的文件级替换顺序
- [x] 手册已明确列出“先不要动”的边界：`FrameworkEntry.start()` 职责、`adapter/cocos/**`、`src/**`
- [x] 启动链路文档、接入指南、验收清单和示例索引都已挂到这份手册
- [x] 运行中的 Guide `启动` 章节已能指向这份手册

## 说明

- 本次 change 只补“文件级替换手册”和入口同步，不涉及运行时行为修改。
- 本次未执行全量仓库 `build / lint / test`；当前 scope 的实际验证以索引重建、文档入口检查和聚焦 TypeScript 解析为准。

## 结果

- [x] 可以归档
