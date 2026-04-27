# Godot 启动流程说明

这份示例只保留一条项目团队最需要的路径：启动框架、打开第一个闪屏 UI、进入首页、自动打开框架说明和 Profiler。

为了保证工程打开后就能验收，示例同时提供：

- Godot 原生运行宿主：`scripts/godot/main_scene.gd`，直接运行主场景即可看到完整流程。
- GodotJS 场景脚本：`scripts/godotjs/framework_entry_node.ts`，挂在 `main.tscn/FrameworkEntry` 节点上，真实调用框架入口。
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

生成路径是 `.godot/GodotJS/scripts/app/**/*.js` 和 `.godot/GodotJS/scripts/godotjs/**/*.js`，这是 GodotJS 编辑器报错里提示的目标路径。构建脚本会把 `framework_entry_node.js` 覆盖为已 bundle 的 CommonJS 入口，避免 GodotJS 直接加载 ESM 依赖。`.godot/` 是本地缓存，不提交到仓库；团队成员首次打开工程或修改 `scripts/app/**/*.ts`、`scripts/godotjs/**/*.ts` 后都应重新执行 `npm run build:godotjs`。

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

真实项目可以把 Config/Preload 替换成热更、登录前配置、网关握手和首批资源预热。

## 4. Profiler 接入

`GodotFrameworkDriver.bootstrap()` 会创建 `RuntimeProfilerModule`，示例启动后会注册默认诊断包 sink。

Godot 真实项目后续应继续补：

- Godot render sampler：DrawCall、三角面、顶点、材质、shader、GPU API。
- Godot memory sampler：总内存、JS heap、texture、buffer、resource cache。
- 移动端日志窗口：复用 `RuntimeProfilerModule` 的日志缓存和诊断包导出能力。

## 5. 最小验收

- Godot 工程能打开并运行 `scenes/main.tscn`。
- 执行 `npm run build:godotjs` 后，编辑器不再出现 `javascript file is missing: res://.godot/GodotJS/...`。
- 运行后可以看到 Splash 先出现，随后切换到 Home，并打开 Profiler HUD 与 Guide Overlay。
- 左侧 Procedure 状态会从 Boot 推进到 Home。
- 左侧 UI 分层状态会显示 Page、HUD、Overlay、Toast 的当前节点。
- `scripts/app/framework-entry.ts` 能通过 TypeScript 检查。
- `npm run check:godot-template` 能确认框架产物、启动入口、Procedure、UI 注册表和五层 UI 分组齐全。
