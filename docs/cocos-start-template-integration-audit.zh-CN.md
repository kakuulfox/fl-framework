# Cocos 启动模板接入审计

本文档说明 `examples/cocos/cocos-start-template` 与 fl-framework 本体之间的验证边界和门禁命令。目标不是检查 Cocos 编辑器缓存是否干净，而是确认示例工程是否严格按框架接入流程运行。

## 三层验证边界

| 层级 | 检查目标 | 主要文件 |
| --- | --- | --- |
| 框架本体 | `dist` 发布产物、adapter 导出、回归测试可用 | `dist/`、`src/`、`adapter/`、`tests/regression/` |
| Cocos adapter | bootstrap options、UI camera、资源、实体、网络、freeze backend 能被 Cocos 宿主接入 | `adapter/cocos/`、`src/base/`、`src/modules/*` |
| 示例接入 | 启动入口、Procedure 流程、UI 配置、prefab 资源、本地包桥接一致 | `examples/cocos/cocos-start-template/` |

## 标准接入链路

1. Cocos 场景节点挂载 `FrameworkEntry`。
2. `FrameworkEntry.start()` 安装模板运行时服务并调用 `this.bootstrap(...)`。
3. bootstrap options 传入 Page、HUD、Popup、Overlay、Toast、Freeze、Entity 等根节点，以及 `TEMPLATE_UI_CONFIGS` 和 `TEMPLATE_ENTITY_PREFABS`。
4. `ProcedureModule` 从 `TemplateBootProcedure` 启动，依次推进配置、热更、网络准备、预加载、首页、登录和大厅范例。
5. UI 通过 `TEMPLATE_UI_CONFIGS` 的 `UIID -> bundleName + prefabPath + component` 注册表打开，不在业务脚本中直接实例化 prefab 绕过框架。
6. 框架发布产物通过 `import-map.json` 映射到 `libs/fl-framework/fl-framework.mjs`，示例工程不保留内部 `.git`，也不把 `library/`、`temp/`、`node_modules/` 纳入根仓库索引。

## 门禁命令

```bash
npm run check:cocos-template
```

该命令会检查：

- `cocos-start-template` 是根仓库普通目录，不是 gitlink/submodule。
- `library/`、`temp/`、`node_modules/` 未被根仓库跟踪，且被示例工程 `.gitignore` 忽略。
- `import-map.json` 指向 `./libs/fl-framework/fl-framework.mjs`。
- Cocos 项目设置启用 `project://import-map.json`。
- `libs/fl-framework` 的 `mjs`、`min.mjs`、`d.ts` 与根 `dist` 产物哈希一致。
- `FrameworkEntry` 仍走 `bootstrap -> Procedure -> UI` 标准流程。
- `template-config.ts` 仍维护 Page、Popup、Overlay、Toast、Guide 等 UI 配置和实体注册表。
- 已注册 UI 控制器、Procedure 脚本、资源 prefab 和启动配置文件存在。

## 推荐组合验证

```bash
npm run check:adapter
npm run test:regression
npm run build-script:cocos
npm run check:cocos-template
```

其中 `build-script:cocos` 会重建框架发布产物，`check:cocos-template` 用于确认重建后的 `dist` 与示例工程 `libs/fl-framework` 没有漂移。

## 非目标

- 不替代 Cocos Creator 编辑器内的场景预览。
- 不检查 `library/`、`temp/` 等编辑器生成缓存内容。
- 不评判说明页视觉设计。
- 不解决外部 MCP 插件或编辑器扩展的运行状态。
