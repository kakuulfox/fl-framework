# Cocos 商业启动模板

配套文档：
- [PROJECT-INTEGRATION.zh-CN.md](./PROJECT-INTEGRATION.zh-CN.md)
- [INTEGRATION-CHECKLIST.zh-CN.md](./INTEGRATION-CHECKLIST.zh-CN.md)
- [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)
- [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)
- [UI-FRAMEWORK-GUIDE.zh-CN.md](./UI-FRAMEWORK-GUIDE.zh-CN.md)
- [COCOS-HOT-UPDATE-GUIDE.zh-CN.md](./COCOS-HOT-UPDATE-GUIDE.zh-CN.md)
- [HOT-UPDATE-RELEASE-SOP.zh-CN.md](./HOT-UPDATE-RELEASE-SOP.zh-CN.md)

这是仓库内基于 Cocos Creator `3.8.7` 整理的 `fl-framework` 示例工程。
它的目标不是展示完整业务，而是提供一套可以直接继续扩展的商业启动模板，重点覆盖：

- 框架启动入口
- 多阶段 Procedure 启动链路
- UI / Popup / Freeze / Entity 的根节点组织方式
- Cocos 编辑器 MCP 桥接与 AI 辅助操作
- 长内容 / 长列表场景可复用的虚拟滚动基线
- 运行时诊断与玩家可见调试面板
- 资源、配置、热更、网络准备的基础骨架
- 可直接替换的项目接入点

## 当前已接入内容
- 启动场景 [assets/scene/main.scene](./assets/scene/main.scene) 已挂载 `FrameworkEntry`
- 运行后会自动创建常用运行时根节点
  - `FrameworkRuntimeRoot`
  - `AppCanvas`
  - `PageRoot`
  - `HUDRoot`
  - `FreezeRoot`
  - `PopupRoot`
  - `OverlayRoot`
  - `ToastRoot`
  - `EntityRoot`
- 工程侧统一使用 `import { ... } from "fl-framework"` 接入框架
- 已提供统一配置入口 [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)
- 已提供完整的多阶段启动流程
  - `TemplateBootProcedure`
  - `TemplateConfigLoadProcedure`
  - `TemplateHotUpdateProcedure`
  - `TemplateNetworkPrepareProcedure`
  - `TemplatePreloadProcedure`
  - `TemplateHomeProcedure`
  - `TemplateLoginProcedure`
  - `TemplateLobbyProcedure`
- 已提供统一 template 服务安装入口
  - `assets/scripts/services/template-runtime-service-installer.ts`
- 已提供项目级运行时接入入口
  - `assets/scripts/project/template-project-runtime.ts`
- 已内置 Cocos 编辑器 MCP 扩展
  - `extensions/cocos-mcp-server`
  - 可在编辑器内启动 HTTP MCP 服务
  - 已提供 `mcp-bridge.js`，可把 stdio MCP 请求桥接到编辑器内服务
- 已提供常驻 UI、Popup、Overlay、Toast 示例
- 已提供登录 / 大厅业务流样例
  - `template-login` 由 `TemplateLoginProcedure` 打开
  - `template-lobby` 由 `TemplateLobbyProcedure` 打开
  - 首页“登录范例”按钮会触发 `HomeProcedure -> LoginProcedure -> LobbyProcedure`
- 已提供真实可运行的框架说明页
  - `assets/scripts/ui/template-guide-ui-ctrl.ts`
  - `assets/scripts/ui/template-guide-content.ts`
  - 说明页自身通过 `VirtualScrollView` 承载长内容
  - 左侧 `运行态` 章节会读取 `TemplateLaunchState` 实时状态
- 已提供启动后默认可见的 Profiler HUD 和玩家可见的运行诊断面板
  - `assets/scripts/ui/template-profiler-ui-ctrl.ts`
  - `assets/resources/ui/template-profiler.prefab`
  - `assets/scripts/ui/template-debug-ui-ctrl.ts`
  - `assets/resources/ui/template-debug.prefab`
  - Profiler HUD 由 `TemplateHomeProcedure` 通过 `UIModule.openUICtrl(TEMPLATE_PROFILER_UI_ID)` 自动打开
  - Debug Overlay 通过 `RuntimeDiagnosticsModule.captureSnapshot()` 展示框架模块链、资源、UI、实体、网络、对象池、内存和 issues
  - Profiler “详情”、首页“运行诊断”、HUD 工具面板“运行诊断”和快捷键 `D` 都通过 `UIModule.openUICtrl(TEMPLATE_DEBUG_UI_ID)` 打开
- 已接入虚拟滚动列表基础能力
  - `assets/scripts/lib/listview/vListview/VScrollView.ts`
  - `assets/scripts/lib/listview/vListview/VScrollViewItem.ts`
  - 支持长列表、不等高、节点/Prefab 复用、下拉刷新、加载更多、分页吸附
- 已接入 template freeze 试点
  - `Popup` 和 `Overlay` 默认开启 `freezeBelow`
  - `FrameworkEntry` 会注入 template 专用 `displayFactory`
  - `FreezeRoot` 固定放在 `HUDRoot` 和 `PopupRoot` 之间
- 已提供本地启动配置资源
  - [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)
- 已接入热更新发布门控示例
  - `releasePhase=preload` 只预下载，不生效
  - `releasePhase=activate` 只激活本地 ready 版本
  - `releasePhase=force_activate` 允许先下载再激活
  - `useNativeUpdater=true` 且原生环境下走 Cocos `native.AssetsManager`

## 启动流程
默认启动链路是一条完整的标准范例，而不是直接把 prefab 手动塞到场景里：

1. `FrameworkBootstrap` 挂在 `assets/scene/main.scene`。
2. `FrameworkEntry.start()` 安装项目运行时服务，并创建 `FrameworkRuntimeRoot / AppCanvas / PageRoot / HUDRoot / PopupRoot / OverlayRoot / ToastRoot / EntityRoot`。
3. `FrameworkEntry.bootstrap(...)` 装配 Cocos adapter、`asset / ui / entity / network / fsm / procedure` 模块、UI 注册表和 Entity 注册表。
4. `ProcedureModule.startProcedure(TemplateBootProcedure)` 启动流程链。
5. `TemplateBootProcedure` 通过 `UIModule.openUICtrl(TEMPLATE_SPLASH_UI_ID)` 打开 `template-splash` 闪屏 UI。
6. `TemplateConfigLoadProcedure -> TemplateHotUpdateProcedure -> TemplateNetworkPrepareProcedure -> TemplatePreloadProcedure` 推进配置、热更、网络和资源预热。
7. `TemplateHomeProcedure` 关闭 `template-splash`，通过 `UIModule.openUICtrl(TEMPLATE_HOME_UI_ID)` 打开 `template-home` 首页。
8. `TemplateHomeProcedure` 同时打开 `template-profiler` HUD，让运行态指标窗口默认可见。
9. 首页稳定后，`TemplateHomeProcedure` 再通过 `UIModule.openUICtrl(TEMPLATE_GUIDE_UI_ID)` 打开 `template-guide` 框架说明 Overlay，并默认定位到左侧 `启动` 章节。
10. 后续可从首页按钮、HUD 工具面板或快捷键继续打开 Popup / Overlay / Toast / Guide / Debug 示例。
11. 首页底部六个快捷入口会直接打开 Guide 的 `启动链路`、`接入替换`、`UI 范例`、`资源治理`、`网络首接`、`验收排障`。
12. 首页“登录范例”按钮会请求业务流切换，`TemplateHomeProcedure` 切到 `TemplateLoginProcedure`。
13. 登录页点击“模拟登录”后，`TemplateLoginProcedure` 切到 `TemplateLobbyProcedure` 并打开大厅页。
13. Popup / Overlay 默认支持遮罩点击关闭、`ESC` 关闭和移动端返回键关闭。
14. Popup / Overlay 覆盖首页时，Page 会切换到 freeze 替身卡片。
15. 关闭上层界面后，freeze 替身会被销毁，真实 Page 恢复显示。

如果你要按这条链路照抄到真实项目，优先阅读 [STARTUP-FLOW.zh-CN.md](./STARTUP-FLOW.zh-CN.md)。如果你已经确定要开始替换文件，再继续看 [STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](./STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)。如果你要把登录、选服和大厅换成真实业务，继续看 [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)。

## 热更新发布门控
示例工程的热更配置集中在 [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)：

```json
{
  "hotUpdate": {
    "useNativeUpdater": false,
    "releasePhase": "preload",
    "targetVersion": "1.1.2",
    "allowDownloadOnActivate": false
  }
}
```

编辑器预览默认使用 mock 执行器；原生包验证时可设置 `useNativeUpdater=true`，由 [template-project-hot-update-executor.ts](./assets/scripts/project/template-project-hot-update-executor.ts) 调用 `createCocosNativeHotUpdateService()` 和 `executeReleaseGate()`。

如果需要更新脚本层资源，构建后的 `main.js` 必须在业务脚本加载前恢复热更搜索路径。本模板由 `scripts/generate-hot-update-manifest.js` 在生成 manifest 前自动给 `build/*/data/main.js` 写入 `HotUpdateSearchPaths` 启动恢复逻辑，不需要改 C++ native 入口。

热更新接入、配置字段、功能验收和各场景示例见 [COCOS-HOT-UPDATE-GUIDE.zh-CN.md](./COCOS-HOT-UPDATE-GUIDE.zh-CN.md)；真实发布、版本号、坏包回退和回退后恢复到最新的标准流程见 [HOT-UPDATE-RELEASE-SOP.zh-CN.md](./HOT-UPDATE-RELEASE-SOP.zh-CN.md)。这部分属于 Cocos adapter / 模板工程接入层，不属于框架核心层。

## UI 注册方式
示例配置默认使用 `ccclass` 字符串写法，减少配置文件中的脚本导入：

```ts
export const TEMPLATE_UI_CONFIGS: UIShowConfigRegistry = {
    [TEMPLATE_HOME_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-home",
        component: "TemplateHomeUICtrl"
    },
    [TEMPLATE_POPUP_UI_ID]: {
        bundleName: "resources",
        prefabPath: "ui/template-popup",
        component: "TemplatePopupUICtrl"
    }
};
```

## 框架同步方案
当前示例工程同时保留两种 Cocos 接入同步方案，方便对比：

### 方案一：本地包方案
```bash
npm run sync:framework:local-package
```

行为：
- 把仓库根目录 `dist/profiles/cocos` 的产物同步到 `libs/fl-framework`
- 自动生成本地包 `package.json`
- 把示例工程依赖切换为 `"fl-framework": "file:libs/fl-framework"`
- 自动执行一次 `npm install`
- 清理 `import-map.json` 和 `assets/framework`

### 方案二：import-map 方案
```bash
npm run sync:framework:import-map
```

行为：
- 把仓库根目录 `dist/profiles/cocos` 的产物同步到 `assets/framework/lib`
- 生成对应 `.meta`
- 恢复 `import-map.json`
- 恢复 `settings/v2/packages/project.json` 中的 `script.importMap`
- 清理 `libs/fl-framework` 和 `node_modules/fl-framework`

### 默认命令
```bash
npm run sync:framework
```

默认等价于本地包方案。

## 编辑器辅助
示例工程里额外保留了 `extensions/cocos-mcp-server`，作用不是参与运行时，而是让 AI 助手或外部工具通过 MCP 直接操作 Cocos Creator 编辑器。

- 在编辑器里可通过 `扩展 -> Cocos MCP Server` 打开面板
- 面板支持启动、停止、重启内置 HTTP MCP 服务
- 如果你的 MCP 客户端只支持 stdio，可以使用 `extensions/cocos-mcp-server/mcp-bridge.js`
- `mcp-bridge.js` 默认转发到 `http://127.0.0.1:3000/mcp`
- 可通过环境变量覆盖
  - `COCOS_MCP_URL`
  - `COCOS_MCP_TIMEOUT`

当前插件覆盖的能力域主要包括：

- `scene`
- `node`
- `prefab`
- `component`
- `asset`
- `project`
- `debug`

建议把它视为“编辑器自动化与批处理入口”，不要把运行时逻辑绑死在这个扩展上。

### 一条最小可复现链路
如果你要验证“框架启动 + UI 框架 + 文档说明 + 编辑器辅助”已经能连起来，推荐先跑这条最小路径：

1. 在 Cocos Creator 里打开 `扩展 -> Cocos MCP Server`，启动 HTTP MCP 服务
2. 外部 MCP 客户端如果只支持 stdio，桥接到 `extensions/cocos-mcp-server/mcp-bridge.js`
3. 用 MCP 查询 / 创建节点或 prefab，确认编辑器链路可用
4. 运行示例工程，观察 `Splash -> Home -> Guide Overlay` 自动打开
5. 在说明页左侧选择 `启动`、`架构`、`模块`、`UI/实体`、`运行态` 等章节，确认内容是框架接入说明，而不是 MCP 工具说明
6. 关闭说明页后，可按 `H`、点击首页“打开框架总览”，或点击首页六个接入导航入口再次打开
7. 确认左上角 Profiler HUD 默认可见；点击 Profiler “详情”、首页“运行诊断”、HUD 工具面板“运行诊断”，或按 `D` 打开 Debug Overlay，确认运行态指标来自框架诊断模块

## 列表能力
示例工程已经接入 `VirtualScrollView / VScrollViewItem`，可以直接作为商业项目的长列表基线。

- 适合说明页、公告、邮件、背包、任务、日志这类长内容或大量条目界面
- 支持等大小和不等大小两种模式
- 支持 `Node` / `Prefab` 两种子项来源
- 支持节点池复用、嵌套滚动拦截、下拉刷新、上拉加载、分页吸附

如果后续要把说明页、帮助中心或长文档界面切成真正的虚拟列表，优先复用这套能力，不要再平行引入第二套滚动实现。

### 当前真实接入样例
示例工程已经把“框架说明”页做成一张真实接入样例，而不是静态占位：

- `assets/scripts/ui/template-guide-ui-ctrl.ts` 负责遮罩关闭、章节切换、运行态刷新和 `VirtualScrollView` 接线
- `assets/scripts/ui/template-guide-content.ts` 负责维护左侧章节和右侧长文档内容
- `assets/resources/ui/template-guide.prefab` 只保留基础容器结构，滚动列表与章节按钮由控制器在运行时补齐
- 这意味着后续项目要做帮助中心、规则页、邮件详情、长公告时，可以直接沿这条接入方式扩展

### 当前业务流样例
示例工程也提供了最小业务流，而不是只停留在启动说明：

- `assets/resources/ui/template-login.prefab` 和 `assets/resources/ui/template-lobby.prefab` 由 MCP 创建并校验
- `assets/scripts/ui/template-login-ui-ctrl.ts` 负责登录页 UI 与“模拟登录”入口
- `assets/scripts/ui/template-lobby-ui-ctrl.ts` 负责大厅页 UI、Toast 和 Guide 入口
- `assets/scripts/procedure/template-login-procedure.ts` 等待登录页发起进入大厅请求
- `assets/scripts/procedure/template-lobby-procedure.ts` 打开登录后的下一张业务 Page
- `assets/scripts/services/template-business-flow-state.ts` 用作 UI 与 Procedure 之间的轻量信号，避免 UI 控制器直接硬切流程
- 具体替换顺序见 [BUSINESS-FLOW-PLAYBOOK.zh-CN.md](./BUSINESS-FLOW-PLAYBOOK.zh-CN.md)

## 使用方式
1. 在当前目录执行同步命令
2. 用 Cocos Creator `3.8.7` 打开本工程
3. 打开 `assets/scene/main.scene`
4. 如需验证编辑器桥接，在编辑器内打开 `扩展 -> Cocos MCP Server`，确认面板可以启动服务
5. 直接预览或运行
6. 观察左上角 Profiler HUD 和右上角状态面板中的启动阶段变化
7. 按 `H` 或点击首页 / 工具面板中的“框架说明”，查看运行中的说明页
8. 点击 Profiler “详情”、按 `D` 或点击首页“运行诊断”，验证 `template-debug` 通过框架 UI 模块打开
9. 关闭说明页后，点击首页“登录范例”，验证进入 `template-login`
10. 在登录页点击“模拟登录”，验证进入 `template-lobby`
11. 进入首页或大厅后点击区域，验证 Popup 打开和关闭
12. 观察首页或大厅是否切换到 freeze 替身卡片
13. 按 `O` 打开 Overlay，验证是否继续覆盖 Popup
14. 按 `ESC` 或点击遮罩，确认关闭顺序是 `Overlay -> Popup`
15. 观察上层关闭后，freeze 替身是否销毁，真实 Page 是否恢复

## 已验证内容
- `npm run sync:framework:local-package`
- `npm run sync:framework:import-map`
- `npx tsc -p tsconfig.json --noEmit`
- 根仓 `npm run build`
- 根仓 `npm run test:regression`

## 推荐优先修改的文件
1. [assets/scripts/template-config.ts](./assets/scripts/template-config.ts)
2. [assets/resources/config/template-bootstrap.json](./assets/resources/config/template-bootstrap.json)
3. [assets/scripts/procedure](./assets/scripts/procedure)
4. [assets/scripts/services](./assets/scripts/services)
5. [assets/scripts/ui](./assets/scripts/ui)
6. [assets/resources/ui](./assets/resources/ui)

## 商业项目建议
- 启动入口只负责装配，不直接堆业务逻辑
- 业务初始化统一收敛到 `procedure`
- 配置加载、握手准备、资源预热都拆成独立阶段
- UI prefab 路径统一维护在注册表，不要散落在业务代码里
- 框架更新后，根据你当前选择的方案重新执行一次同步命令
