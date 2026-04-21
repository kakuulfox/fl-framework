---
feature: cocos-template-login-lobby-flow
created: 2026-04-21
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 已重建 `SKILL.index.json`
- [x] 聚焦 TypeScript 解析通过：`template-config.ts`、`framework-entry.ts`、Home/Login/Lobby Procedure、业务流状态、Home/Login/Lobby UI 控制器、Guide 内容
- [x] MCP `project_refresh_assets(db://assets)` 通过
- [x] MCP `prefab_validate_prefab(db://assets/resources/ui/template-login.prefab)` 通过
- [x] MCP `prefab_validate_prefab(db://assets/resources/ui/template-lobby.prefab)` 通过
- [x] MCP `project_reimport_asset` 对 `template-login.prefab` / `template-lobby.prefab` 通过
- [x] MCP `prefab_get_prefab_info` 可读取 `template-login.prefab` / `template-lobby.prefab`
- [x] MCP `debug_get_console_logs(limit=20)` 返回 `total: 0`

## 结果核验

- [x] `template-login.prefab` 与 `template-lobby.prefab` 由 MCP `node_create_node -> prefab_create_prefab -> prefab_validate_prefab` 创建和校验
- [x] `prefab_duplicate_prefab` 已优先尝试，但当前 MCP 返回“复制功能暂不可用”，所以改走 MCP 创建临时节点并保存 prefab 的路径
- [x] `TEMPLATE_LOGIN_UI_ID` / `TEMPLATE_LOBBY_UI_ID` 已进入 UI 注册表和预加载配置
- [x] `FrameworkEntry` 初始化 `TemplateLoginProcedure` 和 `TemplateLobbyProcedure`
- [x] 首页“登录范例”只写入 `TemplateBusinessFlowState`，由 `TemplateHomeProcedure` 消费请求并切到登录流程
- [x] 登录页“模拟登录”由 `TemplateLoginProcedure` 切到 `TemplateLobbyProcedure`
- [x] 大厅页可继续通过 UI 模块打开 Guide 和 Toast
- [x] README、STARTUP-FLOW、STARTUP-REPLACEMENT-PLAYBOOK、PROJECT-INTEGRATION、INTEGRATION-CHECKLIST、UI-FRAMEWORK-GUIDE、Guide 内容和 examples/SKILL 已同步

## 说明

- 示例工程全量 `npx tsc -p tsconfig.json --noEmit` 仍被 Cocos 3.8.7 引擎声明、扩展声明、MCP 扩展类型和本地 `libs/fl-framework` 声明噪声阻塞；这些错误不是本次 Login/Lobby change 引入。
- 本次实际验收以聚焦 TypeScript 解析、MCP prefab 校验、资源刷新、prefab reimport 和控制台日志为准。
- MCP `prefab_load_prefab` 仍返回 `Message does not exist: scene - load-asset`，因此未作为本次通过项。

## 结果

- [x] 可以归档