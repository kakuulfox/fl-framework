# Cocos Template 项目接入指南

> 适用对象：准备把 `examples/cocos/cocos-start-template` 改造成真实 Cocos 商业项目的项目组
> 适用版本：当前仓库 `fl-framework` + Cocos Creator `3.8.7`

建议先阅读：
- [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)

## 1. 目标
这份文档不解释框架底层实现，只回答一件事：
如何把当前 template 模板稳定地替换成你自己的项目启动工程。

核心原则只有两条：
- 项目侧始终通过单入口导入：

```ts
import { xxx } from "fl-framework";
```

- 优先替换配置、执行器、业务 UI、业务流程，不要一开始就改框架 core 和 adapter 内核

## 2. 建议接入顺序
推荐按下面顺序推进，风险最低：
1. 替换项目基础命名与资源目录
2. 替换 UI 注册表与业务 prefab
3. 替换启动配置与配置加载来源
4. 替换热更执行器
5. 替换网络握手执行器
6. 替换首页流程为真实登录或大厅流程
7. 再补 Entity、数据表、多语言、SDK 等初始化

不要一开始就重写 `FrameworkEntry`。
当前 template 的价值，是它已经把 `bootstrap / procedure / ui / asset / network / hotUpdate` 串成了一条稳定链路。
如果你现在最需要的是“先改哪些文件、后改哪些文件”，直接跳到 [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)。

## 3. 哪些文件应该优先改
### 3.1 第一批必须改
- [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)
  - 维护 UIID、UI 分组、Entity 分组、默认网络参数
- [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)
  - 维护环境、接入点、热更参数、预热列表、功能开关
- [assets/resources/ui](./assets/resources/ui)
  - 用真实业务 prefab 替换示例 prefab
- [assets/scripts/ui](./assets/scripts/ui)
  - 用真实 UI 控制器替换示例控制器

### 3.2 第二批建议改
- [assets/scripts/project/template-project-runtime.ts](./assets/scripts/project/template-project-runtime.ts)
  - 作为项目级运行时安装入口，统一接入配置加载器、热更执行器与握手执行器
- [assets/scripts/services/template-config-service.ts](./assets/scripts/services/template-config-service.ts)
  - 把本地 JSON 加载替换成真实配置来源
- [assets/scripts/services/template-hot-update-service.ts](./assets/scripts/services/template-hot-update-service.ts)
  - 保留服务边界，替换执行器即可
- [assets/scripts/services/template-network-handshake-service.ts](./assets/scripts/services/template-network-handshake-service.ts)
  - 保留服务边界，替换执行器即可
- [assets/scripts/procedure](./assets/scripts/procedure)
  - 把 template 流程替换成登录前业务流程

### 3.3 第三批按业务需要改
- [assets/scripts/services/template-launch-state.ts](./assets/scripts/services/template-launch-state.ts)
- [assets/scene/main.scene](./assets/scene/main.scene)
- [extensions/cocos-mcp-server](./extensions/cocos-mcp-server)
  - 如果项目需要 AI 辅助搭建、批处理节点或 prefab，建议保留这个编辑器扩展
- [assets/scripts/lib/listview/vListview](./assets/scripts/lib/listview/vListview)
  - 如果项目里有说明页、公告、背包、任务、邮件这类长列表，建议优先复用这套虚拟列表基础能力

## 3.4 运行时根节点语义
当前 template 会在运行时自动创建以下根节点：
- `FrameworkRuntimeRoot`
- `AppCanvas`
- `PageRoot`
- `HUDRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`
- `EntityRoot`

建议按这套语义继续接业务，不要再回退到旧的 `UIRoot` 单层命名：
- `PageRoot` 承担全屏页面职责
- `HUDRoot` 承担常驻 HUD 叠加层职责
- `PopupRoot` 承担弹窗职责
- `OverlayRoot` 承担引导、阻断、调试覆盖职责
- `ToastRoot` 承担弱交互短提示职责

如果项目历史代码里仍有 `uiRoot` 概念，可以把它视为 `PageRoot` 的兼容别名，但不建议继续作为新的场景命名标准。

## 4. 哪些边界建议保留
### 4.1 保留 `FrameworkEntry` 作为宿主装配入口
它负责：
- 创建运行时根节点
- 调用 Cocos bootstrap
- 初始化 Procedure 链
- 驱动状态面板

不要把登录、SDK、公告、数据表初始化直接堆进 `start()`。

### 4.2 保留 Procedure 作为启动阶段编排层
建议继续用多阶段链路组织启动：
- `Boot`
- `ConfigLoad`
- `HotUpdate`
- `NetworkPrepare`
- `Preload`
- `Login`
- `Lobby`

这样后续排障、灰度、埋点和超时控制都会更清晰。

### 4.3 保留“服务 + 执行器”模式
当前 template 已把两类最容易变化的外部依赖拆成可替换执行器：
- 热更执行器
- 网络握手执行器

现在还额外提供了统一安装入口：
- [template-runtime-service-installer.ts](./assets/scripts/services/template-runtime-service-installer.ts)
- [template-project-runtime.ts](./assets/scripts/project/template-project-runtime.ts)

推荐做法：
- 项目级入口先修改 `template-project-runtime.ts`
- 项目启动前通过 `configureTemplateRuntimeServices(...)` 一次性安装
- 不要在多个 scene 脚本里分别调用 `TemplateConfigService.setLoader`、`TemplateHotUpdateService.setExecutor`、`TemplateNetworkHandshakeService.setExecutor`

建议继续保持：
- `Procedure` 负责阶段切换
- `Service` 负责调度与共享边界
- `Executor` 负责接真实 SDK、协议、下载器

### 4.4 保留编辑器 MCP 桥接作为工具层，而不是运行时依赖
当前示例工程额外带了：

- [extensions/cocos-mcp-server/package.json](./extensions/cocos-mcp-server/package.json)
- [extensions/cocos-mcp-server/mcp-bridge.js](./extensions/cocos-mcp-server/mcp-bridge.js)

推荐理解方式是：

- `cocos-mcp-server` 属于编辑器工具层
- 适合让 AI 助手或自动化脚本直接查询场景、创建节点、处理 prefab、导入资源
- 不属于运行时框架主链，不要把业务启动或线上逻辑绑定到它

如果团队侧的 MCP 客户端只支持 stdio，可以继续通过 `mcp-bridge.js` 转发到编辑器内的 HTTP MCP 服务。

## 5. UI 接入建议
### 5.1 当前推荐配置方式
当前示例已支持三种方式：
1. Prefab 根节点自带控制器组件
2. 配置 `component: "YourUICtrl"`
3. 配置 `component: YourUICtrlClass`

其中第二种是当前 Cocos 示例默认方案，因为它能减少 `template-config.ts` 中的大量导入。

### 5.2 推荐写法
```ts
export const TEMPLATE_UI_CONFIGS: UIShowConfigRegistry = {
    [UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/xxx",
        component: "YourUICtrl"
    }
};
```

### 5.3 使用字符串组件模式时必须满足
- 组件类带 `@ccclass("YourUICtrl")`
- UI 控制器继承 `CocosUICtrl`
- 脚本已被工程加载
- 配置名与 `ccclass` 注册名一致

### 5.4 Popup 默认关闭行为
template 当前默认约定：
- 遮罩点击可关闭
- `ESC` 可关闭
- 移动端返回键可关闭
- 返回键关闭优先级：`Overlay -> Popup -> Page -> HUD -> Toast`

宿主层接线位置：
- [framework-entry.ts](./assets/scripts/framework-entry.ts)

如果项目需要自定义返回键优先级，建议继续保留这条宿主层入口，不要把平台返回键逻辑散落进具体弹窗脚本里。

### 5.5 Entity 同理
`EntityPrefabRegistry.component` 也支持直接写 `ccclass` 字符串名。
使用时要求：
- 实体组件带 `@ccclass("YourEntity")`
- 实体组件继承 `CocosEntity`
- 配置名与注册名一致

### 5.6 长列表优先复用 VirtualScrollView
当前示例工程已经提供：

- [VScrollView.ts](./assets/scripts/lib/listview/vListview/VScrollView.ts)
- [VScrollViewItem.ts](./assets/scripts/lib/listview/vListview/VScrollViewItem.ts)

推荐做法：

- 说明页、公告、邮件、背包、任务、排行榜等长内容场景优先复用这套列表
- 等大小列表优先用 `itemNode / itemPrefab`
- 不等大小列表优先提供 `getItemHeightFn`
- 总条数变化统一走 `refreshList` / `setTotalCount`

不建议项目一边接入 template，一边再平行引入第二套滚动复用框架，否则后面排查滚动回收、点击、分页和刷新问题会变得很乱。

### 5.7 把说明页当作真实接入演练
当前示例工程已经把“框架说明”页接成一张真实 UI，而不是静态占位文案。

建议你直接把这块当成项目接入演练：

- 看 [template-guide-ui-ctrl.ts](./assets/scripts/ui/template-guide-ui-ctrl.ts)
  - 这里已经串好了遮罩关闭、左侧章节、右侧 `VirtualScrollView` 长内容和运行态状态读取
- 看 [template-guide-content.ts](./assets/scripts/ui/template-guide-content.ts)
  - 这里已经把框架说明拆成 `启动 / 交付 / 架构 / 模块 / 接入 / 资源 / UI实体 / 网络 / 适配 / 验证 / 运行态`，后续容易继续沉淀成项目内帮助中心
- 看 [template-guide.prefab](./assets/resources/ui/template-guide.prefab)
  - 这里只保留基础容器，复杂列表结构交给控制器在运行时补齐

如果项目里要做“规则页 / 帮助中心 / 长公告 / 登录前说明页”，建议直接从这条链路继续演化，而不是再新起一套长文档 UI 模板。

当前示例的标准启动演练是：

1. `FrameworkEntry.start()` 启动框架并注册 UI 配置。
2. `TemplateBootProcedure` 打开 `template-splash`。
3. 配置、热更、网络、预加载流程完成后进入 `TemplateHomeProcedure`。
4. `TemplateHomeProcedure` 打开 `template-home`。
5. 首页稳定后自动打开 `template-guide`，并进入左侧 `启动` 章节。
6. 手动关闭 Guide 后，首页仍保留六个接入导航入口，可继续跳到启动、接入、UI/实体、资源、网络和验证章节。
7. 首页点击“登录范例”后，流程会切到 `TemplateLoginProcedure`，再由登录页进入 `TemplateLobbyProcedure`。

## 6. 推荐替换方式
### 6.1 配置层
当前 template 的配置分四块：
- `network`
- `preload`
- `hotUpdate`
- `features`

项目接入时建议：
- `network` 改成你的环境网关配置、协议名、默认通道
- `preload` 改成登录前和大厅首页必须预热的 UI / bundle
- `hotUpdate` 改成你的版本号、manifest、CDN 路径、发布阶段和变更包列表
- `features` 改成是否启用热更、mock 握手、多语言恢复等开关

### 6.2 热更层
推荐保留：
- [template-hot-update-procedure.ts](./assets/scripts/procedure/template-hot-update-procedure.ts)
- [template-hot-update-service.ts](./assets/scripts/services/template-hot-update-service.ts)

项目级示例已经接入两种执行器路径：
- `useNativeUpdater: false`：走 [template-mock-hot-update-executor.ts](./assets/scripts/services/template-mock-hot-update-executor.ts)，用于编辑器和本地流程演示。
- `useNativeUpdater: true` 且 `sys.isNative`：走 [template-project-hot-update-executor.ts](./assets/scripts/project/template-project-hot-update-executor.ts)，使用 `createCocosNativeHotUpdateService()` 和 `executeReleaseGate()`。

`hotUpdate.releasePhase` 建议由登录服、配置服或发布后台下发：
- `preload`：提前下载目标版本，只保存 ready slot，不生效。
- `activate`：只激活本地已预下载的 ready 版本。
- `force_activate`：本地没有 ready 版本时允许先下载再激活。
- `rollback`：回滚到 previous 或指定本地版本槽。
- `rollback_to_embedded`：回到包体内置资源。

如果要让脚本层热更在重启后生效，还需要在 Cocos 原生主入口加载业务脚本前调用：

```ts
import { applyCocosHotUpdateSearchPaths } from "fl-framework";

applyCocosHotUpdateSearchPaths({
    appId: "godmud-template",
    channel: "dev"
});
```

这个调用点必须早于 `FrameworkEntry.start()`。`TemplateProjectHotUpdateExecutor` 只负责运行时检查、预下载、激活和回滚。

### 6.3 网络层
推荐保留：
- [template-network-prepare-procedure.ts](./assets/scripts/procedure/template-network-prepare-procedure.ts)
- [template-network-handshake-service.ts](./assets/scripts/services/template-network-handshake-service.ts)

优先替换：
- [template-mock-handshake-executor.ts](./assets/scripts/services/template-mock-handshake-executor.ts)

### 6.4 业务流程样板
当前 template 已经提供一条最小业务链路：

- `TemplateHomeProcedure` 保持接入导航页职责
- `TemplateLoginProcedure` 打开 `template-login`
- `TemplateLobbyProcedure` 打开 `template-lobby`
- `TemplateBusinessFlowState` 作为 UI 与 Procedure 之间的轻量信号

真实项目可以按这个顺序替换：

1. 把 `template-login` 换成真实登录页
2. 把“模拟登录”换成账号 SDK / 登录 RPC / 选服流程
3. 把 `template-lobby` 换成大厅或主城页
4. 保留 Procedure 负责切换，不要让 UI 控制器直接决定全局流程

更完整的文件级替换顺序见 [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)。
## 7. 不建议一开始直接改的地方
第一次接入时，不建议直接重构这些内容：
- `adapter/cocos/**`
- `src/**` 框架核心模块
- `bootstrapCocosFramework` 主行为
- `FLFrameworkLaunch` 生命周期

除非你已经明确遇到框架 bug，或者项目边界确实被当前设计卡住。

## 8. 接入完成的最低验收标准
### 8.1 启动链路
- 能从启动场景稳定进入第一屏业务界面
- `FrameworkEntry` 中没有堆叠式业务逻辑
- Procedure 阶段切换顺序符合预期
- `Splash -> Home -> Guide Overlay` 标准范例链路可观察

### 8.2 热更链路
- 关闭热更开关时，流程能稳定跳过
- 开启热更时，能看到阶段进度
- 下载失败、校验失败、应用失败能回传业务层

### 8.3 网络链路
- 通道未注册时能明确报错
- 握手阶段能展示实时进度
- 最终网关、协议、session 等结果可观测

### 8.4 UI 链路
- 首页 UI 能通过注册表打开
- Popup UI 能通过注册表打开
- Popup 层级正确，不会把点击透传给下层
- UI prefab 路径没有散落到业务逻辑文件中
- 说明页 UI 能通过注册表打开
- 说明页的长内容已经走 `VirtualScrollView`
- 说明页左侧 `运行态` 章节能看到当前配置 / 热更 / 网络状态

### 8.5 构建链路
- 能执行 `npm run sync:framework`
- 能执行 `npx tsc -p tsconfig.json --noEmit`
- 如果修改了框架本体，仓库根目录 `npm run build-script:cocos` 能通过

补充说明：
- template 的 `tsconfig.json` 已内置 `"skipLibCheck": true`
- 这是为了隔离 Cocos Creator `3.8.7` 自带类型声明和外部产物声明带来的噪音，不代表业务代码被放弃校验

## 9. 推荐工作流
1. 先替换 UI prefab 和 UI 控制器
2. 再替换配置资源和配置服务
3. 如果项目需要长列表，优先在这一阶段接入 `VirtualScrollView`
4. 然后替换热更执行器
5. 再替换网络握手执行器
6. 最后把首页流程改成真实登录或大厅流程

这样做的好处是：
- 每一步都能单独回归
- 出问题时定位范围小
- 不容易误判为框架底层问题

## 10. 交接建议
如果这个 template 要交给新的 AI 或新的同学继续推进，建议先阅读：
- [README.md](./README.md)
- [PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
- [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)
- [assets/scripts/framework-entry.ts](./assets/scripts/framework-entry.ts)
- [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)
- [assets/scripts/services](./assets/scripts/services)
- [assets/scripts/procedure](./assets/scripts/procedure)
