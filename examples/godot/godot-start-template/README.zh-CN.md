# fl-framework Godot Start Template

这是 Godot/GodotJS 项目的最小商业接入样板，目标是把 Godot 项目按照和 Cocos 示例一致的框架流程跑起来：

`GodotStartTemplateEntry.start() -> Splash UI -> Home UI -> Profiler HUD -> Guide Overlay`

## 目录说明

- `project.godot`：Godot 工程入口，默认主场景是 `res://scenes/main.tscn`。
- `scenes/main.tscn`：Godot 可打开的落地页，用于提示 GodotJS 桥接入口。
- `scripts/app/framework-entry.ts`：项目侧唯一框架启动入口。
- `scripts/app/template-config.ts`：UIID、UI 分层、实体分组、网络通道等项目配置。
- `scripts/app/procedure`：标准启动流程链路。
- `scripts/app/ui/template-ui-controllers.ts`：通过框架 UI 注册表创建 Splash、Home、Profiler、Guide 等界面。
- `scripts/app/host/godot-template-host.ts`：Godot 宿主节点、资源桥和实例化函数示例。
- `libs/fl-framework`：Godot profile 的框架产物，项目侧通过 `import { xxx } from "fl-framework"` 使用。

## 标准接入链路

1. Godot 场景或 GodotJS 宿主创建运行时根节点：`PageRoot / HUDRoot / PopupRoot / OverlayRoot / ToastRoot / EntityRoot`。
2. 宿主调用 `createGodotStartTemplateEntry().start(...)`。
3. `GodotFrameworkDriver.bootstrap(...)` 装配资源、UI、实体、网络和 RuntimeProfiler。
4. `ProcedureModule` 启动 `GodotBootProcedure`。
5. `GodotBootProcedure` 通过 `UIModule.openUICtrl(GODOT_SPLASH_UI_ID)` 打开 Splash。
6. 配置、预加载阶段完成后进入 `GodotHomeProcedure`。
7. `GodotHomeProcedure` 关闭 Splash，打开 Home、Profiler HUD 和 Guide Overlay。

## 项目替换顺序

1. 替换 `GodotTemplateAssetBridge`，接 Godot `ResourceLoader`、PackedScene 或项目自定义资源缓存。
2. 替换 `instantiateGodotTemplateNode`，把 PackedScene 实例化成真实 Godot 节点并挂到对应 root。
3. 替换 `createGodotTemplateUIConfigs()`，维护真实项目的 UIID、prefabPath、UIKind 和控制器工厂。
4. 替换 `GODOT_TEMPLATE_ENTITY_PREFABS`，维护实体资源注册表。
5. 按项目协议替换 `GodotJsonNetworkCodec` 或传入自定义 `networkChannelHelper`。
6. 将 `GodotStartTemplateEntry.update(delta)` 接入 `_process(delta)`，退出时调用 `shutdown()`。

## 验证命令

在仓库根目录执行：

```bash
npm run build-script:godot
npm run check:godot-template
```

如果只检查示例 TypeScript：

```bash
cd examples/godot/godot-start-template
npm run check
```
