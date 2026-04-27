# fl-framework Godot Start Template

这是 Godot/GodotJS 项目的最小商业接入样板，目标是把 Godot 项目按照和 Cocos 示例一致的框架流程跑起来：

`GodotStartTemplateEntry.start() -> Splash UI -> Home UI -> Profiler HUD -> Guide Overlay`

当前示例包含两层入口：

- `scripts/godot/main_scene.gd`：Godot 原生可运行宿主。没有 GodotJS 插件时，直接打开工程也能看到启动链路、UI 分层、Profiler HUD、Guide Overlay 和日志流。
- `scripts/godotjs/framework_entry_node.ts`：真实挂到 `scenes/main.tscn` 的 GodotJS 场景脚本，负责把 Godot 生命周期转发给 `GodotStartTemplateEntry.start/update/shutdown`。
- `scripts/app/framework-entry.ts`：正式框架接入入口。GodotJS、C# bridge 或 Native bridge 应调用这一层启动 `fl-framework`，不要把框架模块散落在多个 Godot 节点脚本里。

## 目录说明

- `project.godot`：Godot 工程入口，默认主场景是 `res://scenes/main.tscn`。
- `scenes/main.tscn`：Godot 可打开的主场景，挂载 `main_scene.gd` 并运行标准启动范例。
- `scripts/godot/main_scene.gd`：Godot 原生宿主范例，动态创建 `PageRoot / HUDRoot / PopupRoot / OverlayRoot / ToastRoot / EntityRoot`。
- `scripts/godotjs/framework_entry_node.ts`：GodotJS 节点脚本范例，演示 TypeScript 脚本如何挂到 Godot 场景并启动框架。
- `scripts/app/framework-entry.ts`：项目侧唯一框架启动入口。
- `scripts/app/template-config.ts`：UIID、UI 分层、实体分组、网络通道等项目配置。
- `scripts/app/procedure`：标准启动流程链路。
- `scripts/app/ui/template-ui-controllers.ts`：通过框架 UI 注册表创建 Splash、Home、Profiler、Guide 等界面。
- `scripts/app/host/godot-template-host.ts`：Godot 宿主节点、资源桥和实例化函数示例。
- `libs/fl-framework`：Godot profile 的框架产物，项目侧通过 `import { xxx } from "fl-framework"` 使用。
- `tsconfig.godotjs.json`：GodotJS 编译配置，把 `scripts/app/**/*.ts` 和 `scripts/godotjs/**/*.ts` 输出到 `.godot/GodotJS`。
- `scripts/build-godotjs-bundle.cjs`：把 GodotJS 入口、示例代码和 `fl-framework` 打成一个 CommonJS 入口脚本，避免 GodotJS 直接 `require()` ESM 包时报错。

## 标准接入链路

1. `main.tscn` 挂载 `FrameworkEntry` GodotJS 子节点。
2. `FrameworkEntryNode._ready()` 调用 `createGodotStartTemplateEntry().start(...)`。
3. `GodotFrameworkDriver.bootstrap(...)` 装配资源、UI、实体、网络和 RuntimeProfiler。
4. `ProcedureModule` 启动 `GodotBootProcedure`。
5. `GodotBootProcedure` 通过 `UIModule.openUICtrl(GODOT_SPLASH_UI_ID)` 打开 Splash。
6. 配置、预加载阶段完成后进入 `GodotHomeProcedure`。
7. `GodotHomeProcedure` 关闭 Splash，打开 Home、Profiler HUD 和 Guide Overlay。

`main_scene.gd` 会用原生 Godot UI 复刻这条链路，方便策划、客户端和引擎接入同学验收流程；`framework_entry_node.ts` 则是真实 GodotJS 挂载入口，用于验证框架在 TypeScript/GodotJS 生命周期里能启动、更新和关闭。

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
   - 中间出现 Guide Overlay。
   - 左侧显示 Procedure 状态和 UI 分层状态。

如果编辑器提示 `javascript file is missing: res://.godot/GodotJS/...`，说明 TypeScript 还没有编译到 GodotJS 缓存目录，重新执行 `npm run build:godotjs` 即可。如果提示 `Unexpected token 'export'`，说明只执行了 tsc 没有执行 bundle，也重新跑 `npm run build:godotjs`。

## 项目替换顺序

1. 替换 `GodotTemplateAssetBridge`，接 Godot `ResourceLoader`、PackedScene 或项目自定义资源缓存。
2. 替换 `instantiateGodotTemplateNode`，把 PackedScene 实例化成真实 Godot 节点并挂到对应 root。
3. 替换 `createGodotTemplateUIConfigs()`，维护真实项目的 UIID、prefabPath、UIKind 和控制器工厂。
4. 替换 `GODOT_TEMPLATE_ENTITY_PREFABS`，维护实体资源注册表。
5. 按项目协议替换 `GodotJsonNetworkCodec` 或传入自定义 `networkChannelHelper`。
6. 将 `GodotStartTemplateEntry.update(delta)` 接入 `_process(delta)`，退出时调用 `shutdown()`。
7. 如果项目已经接入 GodotJS，把 `framework_entry_node.ts` 作为真实场景脚本模板，把 `main_scene.gd` 里的原生演示流程逐步替换成真实 Godot UI 控制器。

## 验证命令

在仓库根目录执行：

```bash
npm run build-script:godot
npm run build:godot-template-js
npm run check:godot-template
```

如果只检查示例 TypeScript：

```bash
cd examples/godot/godot-start-template
npm run check
npm run build:godotjs
```
