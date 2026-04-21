---
name: cocos-template-login-lobby-flow
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/SKILL.md
  - examples/cocos/cocos-start-template/README.md
  - examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md
  - examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md
  - examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md
  - examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md
  - examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md
  - >-
    examples/cocos/cocos-start-template/assets/resources/config/template-bootstrap.json
  - >-
    examples/cocos/cocos-start-template/assets/resources/ui/template-login.prefab
  - >-
    examples/cocos/cocos-start-template/assets/resources/ui/template-lobby.prefab
  - examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts
  - examples/cocos/cocos-start-template/assets/scripts/template-config.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/procedure/template-home-procedure.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/procedure/template-login-procedure.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/procedure/template-lobby-procedure.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/procedure/template-preload-procedure.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/services/template-business-flow-state.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/register-template-ui-controllers.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-login-ui-ctrl.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-lobby-ui-ctrl.ts
  - >-
    examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts
flags: []
---

## 背景

Cocos 启动模板已经完成 `FrameworkEntry.start() -> Splash -> Home -> Guide Overlay` 标准闭环，也把首页做成了运行态接入导航页。但对于真实项目接入来说，用户仍然需要一个最小业务流样板，说明启动闭环之后如何继续接登录、选服、进入大厅等业务流程。

如果只停留在 Home 和 Guide，项目方容易把后续业务流写回 UI 按钮或场景脚本，削弱 Procedure 模块的示范价值。

## 项目上下文

**关联文档：**
- [README.md](../../../../../examples/cocos/cocos-start-template/README.md)
- [STARTUP-FLOW.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](../../../../../examples/cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [PROJECT-INTEGRATION.zh-CN.md](../../../../../examples/cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md)
- [INTEGRATION-CHECKLIST.zh-CN.md](../../../../../examples/cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md)
- [UI-FRAMEWORK-GUIDE.zh-CN.md](../../../../../examples/cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md)

**关联模块：**
- UI 模块：统一注册和打开 `template-login` / `template-lobby`
- Procedure 模块：负责 `HomeProcedure -> LoginProcedure -> LobbyProcedure` 切换
- Asset 模块：预加载新增业务 UI prefab

## 目标

- 新增 `template-login` 和 `template-lobby` 两张业务 Page prefab
- 新增 `TemplateLoginUICtrl` 和 `TemplateLobbyUICtrl`，演示业务 UI 与 Guide / Toast 协作
- 新增 `TemplateLoginProcedure` 和 `TemplateLobbyProcedure`，演示启动后的业务流程切换
- 首页增加“登录范例”入口，但不破坏默认 `Splash -> Home -> Guide` 链路
- 文档和运行态 Guide 同步说明这条业务流样板

## 范围

**涉及：**
- Cocos 示例工程的 UI 注册表、预加载配置、首页控制器、登录/大厅控制器和 Procedure 初始化
- 通过 MCP 创建并校验 `template-login.prefab` 与 `template-lobby.prefab`
- README、启动链路、替换手册、UI 框架说明、项目接入指南、验收清单和示例索引

**不涉及：**
- 修改框架 core / adapter
- 引入真实账号 SDK、真实登录 RPC 或选服协议
- 改变默认自动启动链路
- 修改现有 Guide / Home prefab 结构

## 验收标准

- [ ] MCP 创建并校验 `template-login.prefab` 和 `template-lobby.prefab`
- [ ] `TEMPLATE_UI_CONFIGS` 注册 Login / Lobby 两张 Page
- [ ] 首页“登录范例”入口请求业务流切换，不直接硬实例化 UI
- [ ] `TemplateHomeProcedure` 切到 `TemplateLoginProcedure`，登录页再切到 `TemplateLobbyProcedure`
- [ ] 登录页和大厅页均通过 UI 模块打开
- [ ] 文档和运行态 Guide 内容同步说明这条最小业务流
- [ ] 聚焦脚本解析、prefab 校验、MCP 控制台检查通过
