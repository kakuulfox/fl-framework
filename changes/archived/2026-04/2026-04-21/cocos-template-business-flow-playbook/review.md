---
feature: cocos-template-business-flow-playbook
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-business-flow-playbook`
- Mode: `full`
- Affects: Cocos 示例工程业务流替换手册、配套文档入口、Guide 内容和示例索引

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 新增手册没有混入运行时代码修改
- [x] 文档入口覆盖示例 README、启动链路、替换手册、UI 框架说明、项目接入指南、验收清单和示例索引
- [x] `PROJECT-INTEGRATION.zh-CN.md` 章节顺序已修正
- [x] Guide 内容已同步业务流手册入口

## Findings

- [x] `BUSINESS-FLOW-PLAYBOOK.zh-CN.md` 已把 `Home -> Login -> Lobby` 拆成真实项目可替换的文件级步骤
- [x] 手册明确 UI 只提交用户意图，Procedure 负责全局流程切换
- [x] 手册补充了登录成功、有无角色、选服、公告、session 过期等业务分支建议
- [x] MCP 被定位为编辑器工具层，而不是运行时依赖
- [x] 文档导航现在形成 `STARTUP-FLOW -> STARTUP-REPLACEMENT -> BUSINESS-FLOW -> PROJECT-INTEGRATION -> CHECKLIST` 的阅读顺序

## Decision

- [x] 无需补充修改
- [x] 可以归档