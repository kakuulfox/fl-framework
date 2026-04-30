# Godot 启动流程说明

这份示例只保留一条项目团队最需要的路径：启动框架、打开第一个闪屏 UI、进入首页、自动打开框架说明和 Profiler，并能从 HUD 进入完整运行诊断面板。

为了保证工程打开后就能验收，示例同时提供：

- Godot 原生运行宿主：`scripts/godot/main_scene.gd`，直接运行主场景即可看到完整流程。
- GodotJS 场景脚本源码：`scripts/godotjs/framework_entry_node.ts`。
- GodotJS 场景脚本入口：`.godot/GodotJS/scripts/godotjs/framework_entry_node.js`，由 `npm run build:godotjs` 生成并挂在 `main.tscn/FrameworkEntry` 节点上，真实调用框架入口。
- GodotJS 商业桥接：`scripts/godotjs/godot-runtime-bridge.ts`，创建真实 Godot root，桥接 `ResourceLoader` 和节点实例化。
- TypeScript 正式框架入口：`scripts/app/framework-entry.ts`，GodotJS 或 Native bridge 接入后应调用这一层。

## 1. 启动入口

正式入口文件：`scripts/app/framework-entry.ts`

项目侧只应该从这里启动：

```ts
import { createGodotStartTemplateEntry } from "./scripts/app";

const entry = createGodotStartTemplateEntry();
entry.start({ roots });
```

不要在多个 Godot 节点脚本里分别装配框架模块，否则后续 UI、资源、流程和 Profiler 状态会很难定位。

当前可运行主场景：`scenes/main.tscn`

`main_scene.gd` 会动态创建可视化示例外壳，按延迟推进 Boot、ConfigLoad、Preload、Home 四个阶段，并实际显示 Splash、Home、ProfilerHUD、GuideOverlay 和 Toast。`FrameworkEntry` 节点上的 GodotJS 脚本会同时创建真实 Godot 框架根节点，并调用 `GodotStartTemplateEntry.start({ roots, assetBridge, instantiateNode })`，用于验证 TypeScript 入口已经真实挂到 Godot 场景生命周期。

GodotJS 运行 TypeScript 前需要先生成 JS 缓存：

```bash
npm install
npm run build:godotjs
```

构建过程会先临时生成 `.godot/GodotJS/scripts/app/**/*.js` 和 `.godot/GodotJS/scripts/godotjs/**/*.js`，再把 `framework_entry_node.js` 覆盖为已 bundle 的 CommonJS 入口，并删除除入口外的中间 ES Module 文件。构建脚本位于 `tools/build-godotjs-bundle.cjs`，并通过 `tools/.gdignore` 避免 Godot 把 Node 工具脚本当运行时脚本加载。`.godot/` 是本地缓存，不提交到仓库；团队成员首次打开工程或修改 `scripts/app/**/*.ts`、`scripts/godotjs/**/*.ts` 后都应重新执行 `npm run build:godotjs`。

## 2. 运行时根节点

Godot 示例使用和 Cocos 示例一致的 UI 语义：

- `PageRoot`：全屏页面，例如 Splash、Home、Login、Lobby。
- `HUDRoot`：常驻 HUD，例如 Profiler。
- `PopupRoot`：弹窗。
- `OverlayRoot`：说明页、引导、阻断型诊断面板。
- `ToastRoot`：轻提示。
- `EntityRoot`：实体挂载点。

Godot adapter 已经支持这五个 UI 分组，`uiKind` 会自动落到对应分组。

## 3. Procedure 链路

当前示例流程：

1. `GodotBootProcedure`：打开 Splash。
2. `GodotConfigLoadProcedure`：模拟加载项目配置。
3. `GodotPreloadProcedure`：模拟预加载 UI、表和实体资源。
4. `GodotHomeProcedure`：关闭 Splash，打开 Home、Profiler HUD、Guide Overlay。
5. Profiler HUD：挂在 `HUDRoot`，作为轻量悬浮窗常驻右上角。
6. Runtime Diagnostics Panel：点击 HUD“详情”后通过 `UIModule.openUICtrl(GODOT_PROFILER_PANEL_UI_ID)` 打开，挂在 `OverlayRoot`，用于移动端现场排查。

真实项目可以把 Config/Preload 替换成热更、登录前配置、网关握手和首批资源预热。

## 4. Profiler 接入

`GodotFrameworkDriver.bootstrap()` 会创建 `RuntimeProfilerModule`，示例启动后会注册默认诊断包 sink。GodotJS 入口还会把 `GodotRuntimeProfilerHostAdapter` 注入 `RuntimeProfilerModule.setHostAdapter()`，采样 Godot `Performance / OS / RenderingServer`：

- 渲染：FPS、process/physics 耗时、DrawCall、图元、渲染对象、节点数、贴图显存、buffer 显存、GPU 显存。
- 内存：Godot static memory、static peak、系统内存、JS/Node heap 回退、资源数和节点数。
- 环境：Godot 版本、平台、OS、语言、GPU adapter、图形 API。
- 日志与报告：复用 `RuntimeProfilerModule` 的日志缓存、Inspector 分页、过滤、搜索、报告和诊断包导出动作。

真实商业项目后续只需要把业务侧额外指标继续注册到框架诊断模块，例如 Lua VM、战斗实体、资源包热更、网络 RTT、SDK 状态或业务告警规则。

## 5. 最小验收

- Godot 工程能打开并运行 `scenes/main.tscn`。
- 执行 `npm run build:godotjs` 后，编辑器不再出现 `javascript file is missing: res://.godot/GodotJS/...`。
- 运行后可以看到 Splash 先出现，随后切换到 Home，并打开 Profiler HUD 与 Guide Overlay。
- 点击 Profiler HUD 的“详情”可以打开 Runtime Diagnostics Panel。
- 左侧 Procedure 状态会从 Boot 推进到 Home。
- 左侧 UI 分层状态会显示 Page、HUD、Overlay、Toast 的当前节点。
- `scripts/app/framework-entry.ts` 能通过 TypeScript 检查。
- `npm run check:godot-template` 能确认框架产物、启动入口、Procedure、UI 注册表和五层 UI 分组齐全。

## 6. 商业项目开局建议

从仓库根执行：

```bash
npm run create:godot-project -- --name my-commercial-game --target E:/workspace/my-commercial-game
```

复制出来的新项目会自带 `tools/build-godotjs-bundle.cjs`，因此脱离 `fl-framework` 仓库后仍能执行：

```bash
npm install
npm run build:godotjs
```

正式 release 启动建议：

```ts
createGodotStartTemplateEntry().start({
    profile: "release"
});
```

这样默认不会打开示例 Profiler HUD 和 Guide Overlay；内测包则可以使用 `profile: "staging"` 并按渠道开关重新打开诊断能力。
