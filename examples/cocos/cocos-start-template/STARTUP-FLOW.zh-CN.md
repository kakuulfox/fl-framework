# Cocos Template 标准启动链路

这份文档只回答一个问题：项目组如何把 `examples/cocos/cocos-start-template` 当成标准起步范例，按框架流程启动第一个可运行项目。

它对应的不是“某个单独 UI 页面”，而是完整闭环：

`FrameworkEntry.start() -> Splash UI -> Home UI -> Profiler HUD -> Guide Overlay / Debug Overlay`

## 1. 目标

标准启动范例要证明三件事：

- 框架不是靠场景里手拖 prefab 跑起来，而是通过统一入口和 Procedure 链路启动
- 第一批 UI 都通过框架 UI 模块打开，而不是直接在宿主脚本里 `instantiate`
- 项目组能清楚知道后续应该替换哪些文件，才能把这个模板接成真实项目

## 2. 当前标准链路

### 2.1 场景入口

- 启动场景：`assets/scene/main.scene`
- 入口组件：`FrameworkBootstrap`
- 运行时入口：`assets/scripts/framework-entry.ts`

当前场景不直接堆业务逻辑。场景只负责把引擎生命周期交给 `FrameworkEntry`。

### 2.2 FrameworkEntry.start()

`FrameworkEntry.start()` 负责四件事：

1. 安装项目级运行时服务
2. 创建运行时根节点
3. 执行 `bootstrap(...)` 装配框架模块和适配器
4. 启动 `ProcedureModule`

创建的运行时根节点包括：

- `FrameworkRuntimeRoot`
- `AppCanvas`
- `PageRoot`
- `HUDRoot`
- `FreezeRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`
- `EntityRoot`

## 3. Bootstrap 装配内容

`framework-entry.ts` 当前通过 `bootstrap(...)` 装配：

- Cocos UI 根节点与分层
- `TEMPLATE_UI_CONFIGS`
- `TEMPLATE_ENTITY_PREFABS`
- 网络通道配置
- UI freeze display factory
- `asset / ui / entity / network / fsm / procedure` 等模块

项目接入时，优先替换配置和注册表，不要一开始就改框架 core 或 adapter。

关键文件：

- `assets/scripts/framework-entry.ts`
- `assets/scripts/template-config.ts`
- `assets/scripts/ui/register-template-ui-controllers.ts`
- `assets/resources/config/template-bootstrap.json`

## 4. Procedure 标准启动顺序

示例工程当前启动顺序是：

1. `TemplateBootProcedure`
2. `TemplateConfigLoadProcedure`
3. `TemplateHotUpdateProcedure`
4. `TemplateNetworkPrepareProcedure`
5. `TemplatePreloadProcedure`
6. `TemplateHomeProcedure`

这样做的目的不是“把流程拆碎”，而是让配置、热更、网络、预加载和进入首页的边界可诊断、可替换、可灰度。

## 5. 第一个 UI：Splash

第一个真实 UI 不是首页，而是 `template-splash`。

打开方式：

```ts
uiModule.openUICtrl(TEMPLATE_SPLASH_UI_ID);
```

负责文件：

- `assets/scripts/procedure/template-boot-procedure.ts`
- `assets/scripts/ui/template-splash-ui-ctrl.ts`
- `assets/resources/ui/template-splash.prefab`

这个 UI 的意义：

- 证明首屏也走 UI 框架
- 承接配置、热更、网络和预加载阶段提示
- 成为真实商业项目替换登录前首屏的起点

## 6. 第二个 UI：Home

启动阶段完成后，流程切到 `TemplateHomeProcedure`。

它做两件事：

1. 关闭 Splash
2. 打开 `template-home`

打开方式：

```ts
uiModule.openUICtrl(TEMPLATE_HOME_UI_ID);
```

负责文件：

- `assets/scripts/procedure/template-home-procedure.ts`
- `assets/scripts/ui/template-home-ui-ctrl.ts`
- `assets/resources/ui/template-home.prefab`

Home 不是业务大厅，而是项目接入后的第一个稳定落点。真实项目可以在这里继续切登录、选服或大厅流程。

当前首页还承担一个运行中的接入导航职责：

- 主按钮打开 Guide 总览
- 主按钮打开 Debug Overlay，查看运行时诊断
- `TemplateHomeProcedure` 会自动打开 Profiler HUD，让运行态指标默认可见
- 底部六个快捷入口分别跳到 `启动`、`接入`、`UI/实体`、`资源`、`网络`、`验证` 章节
- “登录范例”按钮会请求业务流程从 `TemplateHomeProcedure` 切到 `TemplateLoginProcedure`

这样项目接入方不需要每次先进入 Guide 再手动找目录。

## 7. 常驻调试 UI：Profiler HUD

Home 打开后，示例工程会自动打开 `template-profiler`。

打开目的：

- 让用户一进入 Home 就能看到 Profiler 窗口，而不是只能从按钮猜测调试能力是否存在
- 演示常驻 HUD 也必须走 `UIShowConfig -> UIModule.openUICtrl -> CocosUICtrlHelper` 标准链路
- 用 `RuntimeDiagnosticsModule.captureSnapshot()` 展示 FPS、运行时间、模块数、UI 数、资源摘要、内存和 issue 数
- 点击 Profiler 里的“详情”按钮会打开完整 `template-debug` Overlay

负责文件：

- `assets/scripts/ui/template-profiler-ui-ctrl.ts`
- `assets/resources/ui/template-profiler.prefab`
- `assets/scripts/template-config.ts`

## 8. 第三个 UI：Guide Overlay

Home 稳定后，示例工程会自动打开 `template-guide`。

打开目的：

- 把“框架说明”本身作为一张真实接入 UI
- 演示 `Overlay` 层、关闭策略、遮罩和长内容列表
- 让项目组在运行态里直接阅读框架说明和启动链路

负责文件：

- `assets/scripts/ui/template-guide-ui-ctrl.ts`
- `assets/scripts/ui/template-guide-content.ts`
- `assets/resources/ui/template-guide.prefab`

当前默认行为：

- 自动打开时定位到左侧 `启动` 章节
- 手动打开时默认回到 `总览`

## 9. 可选调试 UI：Debug Overlay

Home 稳定后，项目组可以手动打开 `template-debug`。

打开目的：
- 把 `RuntimeDiagnosticsModule` 的聚合快照做成玩家运行时可见界面
- 验证调试页本身也走 `UIShowConfig -> UIModule.openUICtrl -> CocosUICtrlHelper` 标准链路
- 让项目组在真机、预览或编辑器运行时直接查看框架模块链、资源、UI、实体、网络、对象池、内存和 issues

负责文件：
- `assets/scripts/ui/template-debug-ui-ctrl.ts`
- `assets/resources/ui/template-debug.prefab`
- `assets/scripts/template-config.ts`

当前入口：
- Profiler HUD “详情”
- 首页“运行诊断”
- HUD 工具面板“运行诊断”
- 快捷键 `D`

## 10. 可选业务流：Login -> Lobby

启动闭环稳定后，首页提供一条最小业务流样例：

1. 首页点击“登录范例”
2. `TemplateBusinessFlowState.requestLoginFlow()` 记录业务请求
3. `TemplateHomeProcedure` 在 update 中消费请求并切到 `TemplateLoginProcedure`
4. `TemplateLoginProcedure` 打开 `template-login` Page
5. 登录页点击“模拟登录”
6. `TemplateLoginProcedure` 切到 `TemplateLobbyProcedure`
7. `TemplateLobbyProcedure` 打开 `template-lobby` Page

这条链路演示的是“业务 UI 只发请求，流程层负责切换”，真实项目可以把这里替换成账号 SDK、登录 RPC、选服和大厅初始化。

## 11. 项目接入时优先替换什么

如果你要把这个模板改成真实项目，推荐顺序是：

1. 替换 `template-bootstrap.json` 的环境、网关、热更和预加载配置
2. 替换 `TEMPLATE_UI_CONFIGS` 中的业务 UI 注册
3. 替换 Splash / Home 的 prefab 和控制器
4. 替换配置加载、热更执行器、网络握手执行器
5. 最后把 `TemplateHomeProcedure` 改成真实登录或大厅流程

不推荐一上来就改：

- `src/**` 框架核心
- `adapter/cocos/**`
- `FrameworkEntry.start()` 的基本职责边界

## 12. 最小验收路径

你至少应该能确认下面这条链路成立：

1. 打开 `main.scene`
2. 运行后进入 `FrameworkEntry.start()`
3. `template-splash` 被 UI 模块打开
4. 配置、热更、网络和预加载流程推进
5. `template-home` 被 UI 模块打开
6. `template-profiler` 作为 HUD 自动打开，左上角出现 Profiler 窗口
7. `template-guide` 作为 Overlay 自动打开
8. 手动关闭 Guide 后，可再次通过首页按钮或 `H` 打开
9. 点击 Profiler “详情”、首页“运行诊断”或按 `D`，打开 `template-debug`
10. 首页点击“登录范例”，进入 `template-login`
11. 登录页点击“模拟登录”，进入 `template-lobby`

## 13. 相关文档

- [README.md](./README.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)
- [PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
- [UI-FRAMEWORK-GUIDE.zh-CN.md](./UI-FRAMEWORK-GUIDE.zh-CN.md)
- [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)
