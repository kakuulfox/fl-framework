# Cocos Template 业务流程替换手册

这份文档只回答一个问题：如何把示例里的 `Home -> Login -> Lobby` 替换成真实项目的登录、选服和大厅流程。

建议阅读顺序：

1. [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)
2. [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
3. 本文
4. [PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
5. [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)

## 1. 当前样例链路

当前 template 的业务流样例是：

```text
TemplateHomeProcedure
-> 首页点击“登录范例”
-> TemplateBusinessFlowState.requestLoginFlow()
-> TemplateHomeProcedure 消费请求
-> TemplateLoginProcedure
-> template-login Page
-> 登录页点击“模拟登录”
-> TemplateBusinessFlowState.requestLobbyFlow()
-> TemplateLoginProcedure 消费请求
-> TemplateLobbyProcedure
-> template-lobby Page
```

这条链路刻意没有让 UI 控制器直接切全局流程。UI 只负责交互，Procedure 负责业务阶段切换。

## 2. 每个文件的职责

| 文件 | 职责 | 真实项目替换建议 |
| --- | --- | --- |
| `template-home-procedure.ts` | 启动完成后的稳定落点 | 可替换成登录前公告、资源确认、选区前置流程 |
| `template-login-procedure.ts` | 登录阶段流程 | 接账号 SDK、登录 RPC、选服前校验 |
| `template-lobby-procedure.ts` | 登录后的业务落点 | 接大厅、主城、角色选择或首个玩法入口 |
| `template-business-flow-state.ts` | UI 与 Procedure 的轻量信号 | 可替换成更正式的 session/auth service，但不要让 UI 直接切流程 |
| `template-login-ui-ctrl.ts` | 登录页交互 | 替换账号输入、SDK 按钮、公告、协议确认 |
| `template-lobby-ui-ctrl.ts` | 大厅页交互 | 替换大厅入口、角色实体、任务、背包、商城等 |
| `template-config.ts` | UIID 和 prefab 注册 | 保持所有业务 UI 统一注册，不要散落路径 |
| `template-bootstrap.json` | 预加载列表 | 把登录和大厅首屏需要的 UI / bundle 纳入预加载 |

## 3. 推荐替换顺序

### 第 1 步：先保住启动闭环

不要一上来删除 `Splash -> Home -> Guide`。
先确认这些仍然成立：

- `FrameworkEntry.start()` 正常启动
- `TemplateBootProcedure` 正常打开 Splash
- 配置、热更、网络、预加载阶段可观测
- `TemplateHomeProcedure` 能打开 Home
- Guide 说明页仍能查看启动和接入章节

### 第 2 步：替换登录 UI

优先替换：

- [assets/resources/ui/template-login.prefab](./assets/resources/ui/template-login.prefab)
- [assets/scripts/ui/template-login-ui-ctrl.ts](./assets/scripts/ui/template-login-ui-ctrl.ts)

建议把这些业务放在登录页：

- 登录方式按钮
- 账号 SDK 回调
- 用户协议确认
- 登录前公告
- 区服入口或最近区服提示

登录页不要直接 `openUICtrl(template-lobby)`，也不要直接改全局状态机。它应该把结果交给 service 或 flow state，再由 Procedure 消费。

### 第 3 步：替换登录流程

优先替换：

- [assets/scripts/procedure/template-login-procedure.ts](./assets/scripts/procedure/template-login-procedure.ts)
- [assets/scripts/services/template-business-flow-state.ts](./assets/scripts/services/template-business-flow-state.ts)

真实项目里建议把 `TemplateBusinessFlowState` 升级成更明确的服务，例如：

- `ProjectAuthService`
- `ProjectSessionService`
- `ProjectGatewayService`

Procedure 可以等待这些服务的结果，再决定进入选服、大厅、重试或回到登录页。

### 第 4 步：替换大厅 UI

优先替换：

- [assets/resources/ui/template-lobby.prefab](./assets/resources/ui/template-lobby.prefab)
- [assets/scripts/ui/template-lobby-ui-ctrl.ts](./assets/scripts/ui/template-lobby-ui-ctrl.ts)

建议大厅页只做首批入口，不要一次塞满所有系统：

- 角色信息
- 货币栏或 HUD 入口
- 主线任务入口
- 背包 / 商城 / 邮件入口
- Guide 或调试入口
- Toast / Popup / Overlay 的基础演示

### 第 5 步：更新配置与预加载

必须同步：

- [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)
- [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)

检查项：

- UIID 是否稳定
- `prefabPath` 是否指向真实 prefab
- `component` 是否与 `@ccclass` 名称一致
- 登录和大厅首屏资源是否进入预加载
- 是否保留 `Page / Popup / Overlay / Toast` 分层语义

## 4. 业务分支怎么接

真实项目通常不是只有登录成功一条路径。建议 Procedure 层处理这些分支：

| 场景 | 建议流向 |
| --- | --- |
| 登录成功且有角色 | `LoginProcedure -> LobbyProcedure` |
| 登录成功但无角色 | `LoginProcedure -> CreateRoleProcedure` |
| 登录失败 | 留在 `LoginProcedure`，让登录页展示错误 |
| 需要选服 | `LoginProcedure -> ServerSelectProcedure -> LobbyProcedure` |
| 需要更新公告 | `LoginProcedure -> NoticeProcedure -> LobbyProcedure` |
| session 过期 | 当前业务流程回到 `LoginProcedure` |

这类分支不建议写在按钮回调里。按钮回调只提交用户意图，流程层根据服务结果切换。

## 5. 不建议这样做

- 不要在 Cocos 场景脚本里直接 `instantiate` 登录页或大厅页
- 不要把账号 SDK 初始化塞进 `FrameworkEntry.start()`
- 不要让 UI 控制器直接调用全局状态机切流程
- 不要把 prefab 路径写在多个业务脚本里
- 不要把登录成功后的所有业务初始化都塞进登录按钮回调

## 6. 最小验收路径

替换后至少验证：

1. 运行后仍能看到 `Splash -> Home -> Guide Overlay`
2. 关闭 Guide 后点击首页“登录范例”或你的真实入口
3. 登录页由 UI 模块打开
4. 登录成功后由 Procedure 切到大厅
5. 大厅页由 UI 模块打开
6. Popup / Overlay / Toast 仍然可以在大厅页上方工作
7. `ESC` / 返回键优先级仍符合 `Overlay -> Popup -> Page -> HUD -> Toast`
8. 登录和大厅 prefab 都能被 Cocos 资源系统识别
9. 预加载列表覆盖登录和大厅首屏需要的 UI

## 7. 与 MCP 的关系

当前 `template-login.prefab` 和 `template-lobby.prefab` 是通过 MCP 创建并校验的示例 prefab。

推荐继续使用 MCP 做这些事：

- 创建或复制业务 prefab 骨架
- 刷新资源库
- 校验 prefab 格式
- 查询 asset info
- 检查编辑器控制台日志

但 MCP 只是编辑器工具层，不是运行时依赖。线上逻辑仍然只依赖 `fl-framework`、Cocos adapter、UI 注册表和 Procedure 链路。