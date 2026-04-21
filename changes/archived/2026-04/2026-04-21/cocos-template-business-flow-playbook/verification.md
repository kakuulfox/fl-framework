---
feature: cocos-template-business-flow-playbook
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-guide-content.ts`
- [x] 文档入口检索通过：README、STARTUP-FLOW、STARTUP-REPLACEMENT-PLAYBOOK、UI-FRAMEWORK-GUIDE、PROJECT-INTEGRATION、INTEGRATION-CHECKLIST、examples/SKILL
- [x] `PROJECT-INTEGRATION.zh-CN.md` 的 6.x 章节顺序为 `6.1 / 6.2 / 6.3 / 6.4`

## 结果核验

- [x] 已新增 `BUSINESS-FLOW-PLAYBOOK.zh-CN.md`
- [x] 手册覆盖当前样例链路、文件职责、替换顺序、业务分支、不建议做法、验收路径和 MCP 边界
- [x] README 已把业务流手册纳入配套文档和业务流样例说明
- [x] STARTUP-FLOW / STARTUP-REPLACEMENT-PLAYBOOK / UI-FRAMEWORK-GUIDE / PROJECT-INTEGRATION / INTEGRATION-CHECKLIST 均已同步入口或验收项
- [x] Guide `startup` 章节的业务流卡片已指向业务流替换手册

## 说明

- 本次 change 只做文档与 Guide 内容收口，不修改 prefab 或运行时代码。
- 未执行全量仓库 `build / lint / test`；当前 scope 的验证以索引重建、聚焦脚本解析和文档入口核对为准。

## 结果

- [x] 可以归档