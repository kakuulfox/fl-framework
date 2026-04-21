---
name: cocos-template-business-flow-playbook
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/BUSINESS-FLOW-PLAYBOOK.zh-CN.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md
  - examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md
  - examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md
  - examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts
flags: []
---

## 背景

上一轮已经新增 `HomeProcedure -> LoginProcedure -> LobbyProcedure` 的最小业务流样板。代码链路已经能说明业务 UI 应通过 UI 注册表和 Procedure 打开，但项目接入方还缺一份专门回答“如何把示例登录/大厅替换成真实登录、选服和大厅”的文件级手册。

同时，`PROJECT-INTEGRATION.zh-CN.md` 中新增的业务流程样板章节编号插入到了 `6.2` 前面，阅读顺序需要整理。

## 目标

- 新增独立的业务流程替换手册，覆盖 Login / Lobby 的文件职责、替换顺序、业务分支和验收路径
- 把 README、启动链路、启动替换手册、UI 框架说明、项目接入指南、验收清单和示例索引统一挂载到新手册
- 修正 `PROJECT-INTEGRATION.zh-CN.md` 的 6.x 章节顺序
- 在运行态 Guide 内容中明确业务流替换手册入口

## 范围

**涉及：**
- `BUSINESS-FLOW-PLAYBOOK.zh-CN.md`
- 示例工程 README / STARTUP-FLOW / STARTUP-REPLACEMENT-PLAYBOOK / UI-FRAMEWORK-GUIDE / PROJECT-INTEGRATION / INTEGRATION-CHECKLIST
- `examples/SKILL.md`
- `template-guide-content.ts`
- `SKILL.index.json`

**不涉及：**
- 修改运行时代码逻辑
- 修改 prefab
- 修改框架 core / adapter
- 新增真实账号 SDK 或网络协议

## 验收标准

- [ ] 新增业务流程替换手册，能指导真实项目替换登录、选服和大厅
- [ ] 文档入口都能指向 `BUSINESS-FLOW-PLAYBOOK.zh-CN.md`
- [ ] `PROJECT-INTEGRATION.zh-CN.md` 的 6.x 章节顺序正确
- [ ] Guide 内容能提示业务流替换手册
- [ ] `SKILL.index.json` 已重建
- [ ] 聚焦 TypeScript 解析通过：`template-guide-content.ts`
