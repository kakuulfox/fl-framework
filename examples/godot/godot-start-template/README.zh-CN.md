# fl-framework Godot Start Template

这是 Godot/GodotJS 项目的最小商业接入样板，目标是把 Godot 项目按照和 Cocos 示例一致的框架流程跑起来：

`GodotStartTemplateEntry.start() -> Splash UI -> Home UI -> Profiler HUD -> Runtime Diagnostics Panel -> Guide Overlay`

当前示例包含两层入口：

- `scripts/godot/main_scene.gd`：Godot 原生可运行宿主。没有 GodotJS 插件时，直接打开工程也能看到启动链路、UI 分层、Profiler HUD、Guide Overlay 和日志流。
- `scripts/godotjs/framework_entry_node.ts`：GodotJS 场景脚本源码。`npm run build:godotjs` 会把它和 `scripts/app` 打成 `.godot/GodotJS/scripts/godotjs/framework_entry_node.js`，`scenes/main.tscn` 实际挂载的是这个 bundle，避免 GodotJS 编辑器把中间 ESModule 当 CommonJS 加载。
- `scripts/app/framework-entry.ts`：正式框架接入入口。GodotJS、C# bridge 或 Native bridge 应调用这一层启动 `fl-framework`，不要把框架模块散落在多个 Godot 节点脚本里。

## 目录说明

- `project.godot`：Godot 工程入口，默认主场景是 `res://scenes/main.tscn`。
- `scenes/main.tscn`：Godot 可打开的主场景，挂载 `main_scene.gd` 并运行标准启动范例。
- `scripts/godot/main_scene.gd`：Godot 原生宿主范例，动态创建 `PageRoot / HUDRoot / PopupRoot / OverlayRoot / ToastRoot / EntityRoot`。
- `scripts/godotjs/framework_entry_node.ts`：GodotJS 节点脚本源码，构建后由 `.godot/GodotJS/scripts/godotjs/framework_entry_node.js` 挂到 Godot 场景并启动框架。
- `scripts/godotjs/godot-runtime-bridge.ts`：商业项目接入桥，创建真实 Godot 运行时根节点，封装 `ResourceLoader`、PackedScene 实例化、节点显隐、重挂父节点和层级深度，并通过 `GodotRuntimeProfilerHostAdapter` 采样 Godot `Performance / OS / RenderingServer`。
- `scripts/app/framework-entry.ts`：项目侧唯一框架启动入口。
- `scripts/app/template-config.ts`：UIID、UI 分层、实体分组、网络通道等项目配置。
- `scripts/app/procedure`：标准启动流程链路。
- `scripts/app/ui/template-ui-controllers.ts`：通过框架 UI 注册表创建 Splash、Home、Profiler HUD、Runtime Diagnostics Panel、Guide 等界面。
- `scripts/app/ui/godot-profiler-ui-controllers.ts`：Godot 示例的运行诊断 UI 控制器，复用框架 `RuntimeProfilerModule.captureSnapshot/captureInspectorView/executeInspectorAction`。
- `scripts/app/host/godot-template-host.ts`：Godot 宿主节点、资源桥和实例化函数示例。
- `ui/*.tscn`：可被 `ResourceLoader` 真实加载的 UI 场景资源，`bundleName=ui` 时 `prefabPath` 只写资源名，例如 `template-home`、`template-profiler-hud`、`template-profiler-panel`。
- `entity/**/*.tscn`：可被实体模块真实加载的实体场景资源，路径与 `GODOT_TEMPLATE_ENTITY_PREFABS` 对应。
- `libs/fl-framework`：Godot profile 的框架产物，项目侧通过 `import { xxx } from "fl-framework"` 使用。目录内放置了 `.gdignore`，避免 Godot/GodotJS 把 `.mjs` / `.d.ts` 误判为场景脚本资源。
- `tsconfig.godotjs.json`：GodotJS 编译配置，把 `scripts/app/**/*.ts` 和 `scripts/godotjs/**/*.ts` 输出到 `.godot/GodotJS`。
- 仓库根 `scripts/build-godot-start-template-js.cjs`：把 GodotJS 入口、示例代码和 `fl-framework` 打成一个 CommonJS 入口脚本，避免 GodotJS 直接 `require()` ESM 包时报错。该构建脚本刻意不放在 Godot 工程 `res://scripts` 下，避免 GodotJS 把 Node 工具脚本当运行时脚本加载。

## 标准接入链路

1. `main.tscn` 挂载 `FrameworkEntry` GodotJS 子节点。
2. `FrameworkEntryNode._ready()` 创建真实 Godot `FrameworkRuntimeRoot / PageRoot / HUDRoot / PopupRoot / OverlayRoot / ToastRoot / EntityRoot`。
3. `FrameworkEntryNode` 调用 `createGodotStartTemplateEntry().start({ roots, assetBridge, instantiateNode })`。
4. `GodotFrameworkDriver.bootstrap(...)` 装配资源、UI、实体、网络和 RuntimeProfiler。
5. `GodotRuntimeAssetBridge` 优先通过 `ResourceLoader` 加载真实 `.tscn`，没有资源时回退到动态 Godot 节点，方便新项目先跑通流程。
6. `ProcedureModule` 启动 `GodotBootProcedure`。
7. `GodotBootProcedure` 通过 `UIModule.openUICtrl(GODOT_SPLASH_UI_ID)` 打开 Splash。
8. 配置、预加载阶段完成后进入 `GodotHomeProcedure`。
9. `GodotHomeProcedure` 关闭 Splash，打开 Home、Profiler HUD 和 Guide Overlay。
10. Profiler HUD 走 `HUDRoot`，点击“详情”会通过框架 UI 注册表打开 `GODOT_PROFILER_PANEL_UI_ID` 对应的 Runtime Diagnostics Panel，面板走 `OverlayRoot`，不是 Godot 场景硬编码。

`main_scene.gd` 会用原生 Godot UI 复刻这条链路，方便策划、客户端和引擎接入同学验收流程；构建后的 `framework_entry_node.js` bundle 和 `godot-runtime-bridge.ts` 则是真实 GodotJS 挂载入口，用于验证框架在 TypeScript/GodotJS 生命周期里能启动、更新、打开 UI 并关闭。

## 直接运行

1. 安装依赖并生成 GodotJS 运行时 JS。构建会先执行 TypeScript，再把 `FrameworkEntryNode + fl-framework` bundle 成 GodotJS 可加载格式：

```bash
npm install
npm run build:godotjs
```

2. 用 Godot 4.6.1/GodotJS 打开本目录。
3. 运行默认主场景 `res://scenes/main.tscn`。
4. 预期可见：
   - Splash UI 先出现。
   - 配置和预加载阶段自动推进。
   - Home UI 打开。
   - 右上角出现 Profiler HUD。
   - 点击 HUD 的“详情”可以打开 Runtime Diagnostics Panel，查看总览、归因、控制、规则、渲染、曲线、内存、资源、时间线、日志、框架、资产、UI、实体、流程、网络、对象池和问题页。
   - 中间出现 Guide Overlay。
   - 左侧显示 Procedure 状态和 UI 分层状态。

如果编辑器提示 `javascript file is missing: res://.godot/GodotJS/...`，说明 TypeScript 还没有编译到 GodotJS 缓存目录，重新执行 `npm run build:godotjs` 即可。如果提示 `Unexpected token 'export'` 或 `Cannot use import statement outside a module`，说明 `.godot/GodotJS/scripts` 里残留了旧的 tsc 中间 ES Module 文件，也重新跑 `npm run build:godotjs`；新构建脚本会只保留 `godotjs/framework_entry_node.js` 这个 CommonJS bundle，并清掉 `scripts/app/**/*.js` 等中间产物。构建脚本位于 `tools/build-godotjs-bundle.cjs`，`tools/.gdignore` 会阻止 Godot 把 Node 工具脚本当游戏资源加载。

## 开新商业项目

在 `fl-framework` 仓库根执行：

```bash
npm run create:godot-project -- --name my-commercial-game --target E:/workspace/my-commercial-game
```

脚手架会复制本模板并自动处理：

- 改写 `project.godot` 的 `config/name`。
- 改写 `package.json` / `package-lock.json` 的 npm 包名。
- 保留 `libs/fl-framework`、`tools/build-godotjs-bundle.cjs`、`scripts/app`、`scripts/godotjs`、`ui`、`entity` 等商业接入骨架。
- 排除 `.godot/`、`node_modules/`、`gen/`、`typings/`、`android/` 和 `*.uid` 本地缓存。
- 生成 `COMMERCIAL-CHECKLIST.zh-CN.md`。

进入新项目后执行：

```bash
npm install
npm run build:godotjs
```

然后用 Godot 4.6.1/GodotJS 打开新项目目录，运行 `res://scenes/main.tscn`。

## Release 调试开关

模板默认是 `development`，会自动打开 Profiler HUD 和 Guide Overlay。商业 release 入口建议显式传入：

```ts
createGodotStartTemplateEntry().start({
    profile: "release"
});
```

`release` 默认行为：

- `enableProfilerHud=false`
- `enableGuideOverlay=false`
- `enableRuntimeDiagnostics=false`
- `enableNetworkChannel=true`

如果项目要做内测包，可以使用：

```ts
createGodotStartTemplateEntry().start({
    profile: "staging",
    enableProfilerHud: true,
    enableRuntimeDiagnostics: true
});
```

这套开关只控制模板默认 UI 和诊断采样，正式项目仍然可以在 GM、内部渠道或远程配置下手动打开 Runtime Diagnostics。

## 项目替换顺序

1. 先保留 `GodotRuntimeAssetBridge`，按 `bundleName + prefabPath` 指到真实 `res://...tscn` 或项目资源目录；桥接层会自动尝试 `ResourceLoader`。
2. 如果项目有自定义资源系统，替换 `GodotRuntimeAssetBridge` 的加载策略，保持 `GodotAssetBridge` 接口不变。
3. 如果项目有复杂实例化协议，替换 `instantiateGodotRuntimeNode`，但仍返回支持 `setVisible/reparent/setDepth` 的 handle。
4. 替换 `createGodotTemplateUIConfigs()`，维护真实项目的 UIID、`bundleName`、`prefabPath`、UIKind 和控制器工厂。
5. 替换 `GODOT_TEMPLATE_ENTITY_PREFABS`，维护实体资源注册表。
6. 按项目协议替换 `GodotJsonNetworkCodec` 或传入自定义 `networkChannelHelper`。
7. 将 `GodotStartTemplateEntry.update(delta)` 接入 `_process(delta)`，退出时调用 `shutdown()`。
8. 把构建后的 `.godot/GodotJS/scripts/godotjs/framework_entry_node.js` 作为商业项目场景脚本入口；`framework_entry_node.ts` 作为源码维护，`main_scene.gd` 只保留为示例可视化外壳，真实项目可以删除或改成自己的启动场景。

## 验证命令

在仓库根目录执行：

```bash
npm run build-script:godot
npm run build:godot-template-js
npm run check:godot-template
npm run check:godot-commercial -- D:/godot-v8/godot.windows.editor.x86_64.exe
```

如果只检查示例 TypeScript：

```bash
cd examples/godot/godot-start-template
npm run check
npm run build:godotjs
```
