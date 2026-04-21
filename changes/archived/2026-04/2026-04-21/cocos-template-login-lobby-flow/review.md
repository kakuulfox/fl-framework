---
feature: cocos-template-login-lobby-flow
created: 2026-04-21
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-login-lobby-flow`
- Mode: `full`
- Affects: Cocos 示例工程的 Login/Lobby 业务流样板、UI 注册、Procedure 切换、预加载配置、运行态 Guide 内容和配套文档

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 新增业务流没有破坏默认 `Splash -> Home -> Guide Overlay` 链路
- [x] Login / Lobby 都通过 UI 注册表和 Procedure 打开，不从场景脚本直接实例化
- [x] 首页按钮只发起业务流请求，流程切换仍由 Procedure 负责
- [x] 新 prefab 创建优先走 MCP，并记录了不可用 MCP 工具的降级路径
- [x] 文档和运行态 Guide 内容已同步业务流样板

## Findings

- [x] `template-login.prefab` / `template-lobby.prefab` 已通过 MCP 创建、校验、reimport 和 asset info 读取
- [x] `TemplateBusinessFlowState` 把 UI 点击与 Procedure 切换解耦，避免按钮回调直接控制全局状态机
- [x] `TemplateHomeProcedure -> TemplateLoginProcedure -> TemplateLobbyProcedure` 已形成最小可照抄业务链路
- [x] `TemplateLoginUICtrl` 展示登录页入口，`TemplateLobbyUICtrl` 展示大厅页继续打开 Guide / Toast 的能力
- [x] `template-bootstrap.json` 已把 Login / Lobby UIID 纳入预加载列表
- [x] 当前风险只剩运行态人工视觉验收；静态解析和 MCP 资源校验已覆盖本次主要风险

## Decision

- [x] 无需补充修改
- [x] 可以归档