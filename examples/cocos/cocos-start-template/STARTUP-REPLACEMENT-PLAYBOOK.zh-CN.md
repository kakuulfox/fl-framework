# Cocos Template 启动替换手册

这份文档不是解释框架原理，而是给项目接入方一份“按什么顺序、先改哪些文件、哪些边界先不要动”的文件级操作手册。

建议阅读顺序：

1. [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)
2. 本文
3. [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)
4. [PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
5. [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)

## 1. 先记住一条原则

把 template 接成真实项目时，优先替换：

- 配置
- 执行器
- UI 注册表
- 业务 prefab
- Procedure 末端业务流

先不要急着替换：

- `FrameworkEntry.start()` 的基本职责
- `adapter/cocos/**`
- `src/**` 框架核心

这样做的目的是保住已经验证过的启动闭环，只替换项目私有内容。

## 2. 文件级替换顺序

### 第 1 批：配置先跑通

先改这些文件：

- [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)
- [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)

你要完成的事情：

- 把 `projectName / environment / defaultLanguage` 改成真实项目值
- 把 `network.gateway / backupGateways / handshakeProtocol` 改成真实接入点
- 把 `hotUpdate` 改成真实版本、manifest、CDN 路径
- 把 `preload.preloadUIIds / preload.preloadBundles` 改成真实首包预热列表
- 在 `template-config.ts` 里先稳定 UIID、UI 分层、默认网络参数和关闭优先级

这一批完成后，你应该先验证：

- 启动流程还能走通
- 状态面板能看到配置、热更和网络阶段信息
- `Splash -> Home -> Guide Overlay` 仍然成立

### 第 2 批：替换项目运行时执行器

再改这些文件：

- [assets/scripts/project/template-project-runtime.ts](./assets/scripts/project/template-project-runtime.ts)
- [assets/scripts/services/template-runtime-service-installer.ts](./assets/scripts/services/template-runtime-service-installer.ts)
- [assets/scripts/services/template-config-service.ts](./assets/scripts/services/template-config-service.ts)
- [assets/scripts/services/template-hot-update-service.ts](./assets/scripts/services/template-hot-update-service.ts)
- [assets/scripts/services/template-network-handshake-service.ts](./assets/scripts/services/template-network-handshake-service.ts)

优先替换这些执行器或加载来源：

- 配置加载来源
- 热更执行器
- 握手执行器

建议做法：

- 把项目自己的加载器和执行器集中装进 `template-project-runtime.ts`
- 启动前通过统一安装入口一次性注入
- 不要在多个场景脚本或 UI 脚本里零散设置 service

### 第 3 批：替换第一批业务 UI

重点文件：

- [assets/resources/ui/template-splash.prefab](./assets/resources/ui/template-splash.prefab)
- [assets/resources/ui/template-home.prefab](./assets/resources/ui/template-home.prefab)
- [assets/resources/ui/template-login.prefab](./assets/resources/ui/template-login.prefab)
- [assets/resources/ui/template-lobby.prefab](./assets/resources/ui/template-lobby.prefab)
- [assets/scripts/ui/template-splash-ui-ctrl.ts](./assets/scripts/ui/template-splash-ui-ctrl.ts)
- [assets/scripts/ui/template-home-ui-ctrl.ts](./assets/scripts/ui/template-home-ui-ctrl.ts)
- [assets/scripts/ui/register-template-ui-controllers.ts](./assets/scripts/ui/register-template-ui-controllers.ts)

建议顺序：

1. 先替换 `Splash` 文案、进度和品牌信息
2. 再替换 `Home` 为真实登录页或大厅入口
3. 最后更新 `register-template-ui-controllers.ts`，保证新控制器已经被工程加载

这一批的原则是：

- UI 仍然通过 `TEMPLATE_UI_CONFIGS` 注册
- UI 仍然通过 `UIModule.openUICtrl(...)` 打开
- 不要回退到场景脚本里手动 `instantiate prefab`

### 第 4 批：替换 Procedure 末端业务流

重点文件：

- [assets/scripts/procedure/template-boot-procedure.ts](./assets/scripts/procedure/template-boot-procedure.ts)
- [assets/scripts/procedure/template-config-load-procedure.ts](./assets/scripts/procedure/template-config-load-procedure.ts)
- [assets/scripts/procedure/template-hot-update-procedure.ts](./assets/scripts/procedure/template-hot-update-procedure.ts)
- [assets/scripts/procedure/template-network-prepare-procedure.ts](./assets/scripts/procedure/template-network-prepare-procedure.ts)
- [assets/scripts/procedure/template-preload-procedure.ts](./assets/scripts/procedure/template-preload-procedure.ts)
- [assets/scripts/procedure/template-home-procedure.ts](./assets/scripts/procedure/template-home-procedure.ts)

建议保留不动的部分：

- `Boot -> ConfigLoad -> HotUpdate -> NetworkPrepare -> Preload` 这条基础阶段链

建议替换的部分：

- `TemplateHomeProcedure` 的落点
- 首页之后的业务跳转
- 是否进入登录页、选服页或大厅页

换句话说，先把“进入首页前”的技术链路保住，再把“首页后”的业务流换成你自己的。

## 3. 每个文件到底承担什么职责

| 文件 | 是否优先改 | 作用 |
| --- | --- | --- |
| `framework-entry.ts` | 否 | 宿主入口，负责运行时根、bootstrap 和键盘/关闭接线 |
| `template-bootstrap.json` | 是 | 启动配置、网络、热更、预热、功能开关 |
| `template-config.ts` | 是 | UIID、Entity、分层、UI 注册表、默认参数 |
| `template-project-runtime.ts` | 是 | 项目级 service 安装入口 |
| `template-splash-ui-ctrl.ts` | 是 | 启动首屏 UI |
| `template-home-ui-ctrl.ts` | 是 | 第一个稳定业务落点 |
| `template-home-procedure.ts` | 是 | Splash 结束后进入哪个业务页 |
| `template-guide-ui-ctrl.ts` | 否 | 框架说明与长内容 UI 范例 |
| `template-guide-content.ts` | 否 | 框架说明内容源与运行态章节 |
| `extensions/cocos-mcp-server/**` | 按需 | 编辑器工具链，不是运行时主链 |

## 4. 一条推荐替换路径

如果你要把这个 template 改成真实项目，我建议按这条最稳的顺序：

1. 改 `template-bootstrap.json`
2. 改 `template-config.ts`
3. 注入真实配置/热更/握手执行器
4. 替换 `template-splash` 和 `template-home`
5. 把 `TemplateHomeProcedure` 改成真实登录或大厅流
6. 最后再替换 Popup、Overlay、Toast、Entity 和长列表页面

这样每一步都可以单独回归，不会把问题全部叠到一个大 diff 里。

## 5. 一个最小替换目标

做完第一阶段接入后，至少要满足：

- 场景仍然通过 `FrameworkEntry.start()` 启动
- `Splash` 仍然由 UI 框架打开
- 配置、热更、网络、预加载阶段仍然可观测
- 首页或登录页由 UI 注册表打开
- 首页后的业务跳转已经替换成真实项目流程

## 6. 什么暂时不要删

以下内容即使不是最终业务，也建议先保留：

- `template-guide` 说明页
- `TemplateLaunchState`
- 状态面板
- `VirtualScrollView`
- `cocos-mcp-server`（如果团队还会继续做编辑器自动化）

理由很简单：

- `template-guide` 是真实的长内容 UI 范例
- `TemplateLaunchState` 和状态面板是当前最容易观察启动链路的地方
- `VirtualScrollView` 已经是可复用的长列表基线
- `cocos-mcp-server` 是编辑器自动化工具，不影响运行时

## 7. 对应验收

替换过程中，建议同步勾选：

- [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)

如果你需要看“这条链路本来应该怎么跑”，回到：

- [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)

如果你需要把登录、选服和大厅换成真实项目流程，继续看：

- [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)
