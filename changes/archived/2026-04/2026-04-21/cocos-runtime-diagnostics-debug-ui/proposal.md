---
name: cocos-runtime-diagnostics-debug-ui
status: archived
created: 2026-04-21T00:00:00.000Z
affects:
  - examples/cocos/cocos-start-template
flags:
  - cross_module
  - complex_feature
  - multi_file_change
---

## 背景

上一轮已经在框架本体中补齐 `RuntimeDiagnosticsModule`，它可以聚合框架模块链、Asset、UI、Entity、Network、ObjectPool 与内存采样。但 Cocos 示例工程目前仍主要通过右上角工具面板和控制台日志观察运行态，缺少一份可直接给项目组参照的“标准 UI 接入范例”。

用户希望 `cocos-start-template` 不只是说明文档，而是严格展示真实项目接入链路：

- `FrameworkEntry.start()` 启动框架并装配 adapter。
- Procedure 打开第一屏 Splash。
- 启动流程完成后进入 Home。
- Home 和运行工具都通过框架 UI 模块打开说明 UI 与调试 UI。
- 玩家运行时能够看到框架状态、资源依赖、内存状态、UI 层级、网络和对象池等指标。

因此本 change 聚焦把运行时诊断做成 Cocos 示例工程中的标准 UI，而不是继续扩展核心框架 API。

## 目标

- 新增一个玩家可见的 Cocos Debug Overlay，用于展示 `RuntimeDiagnosticsModule.captureSnapshot()` 的聚合快照。
- Debug Overlay 必须按现有 UI 框架流程接入：`template-config.ts` 注册 UIID、prefabPath、layer、mask、modal、closePolicy 和 controller component。
- Debug Overlay 必须能从 Home、右上角工具面板和快捷键打开，形成“启动框架 -> 闪屏 UI -> 首页 -> 框架说明 UI / 运行诊断 UI”的完整范例。
- 示例工程集成校验需要覆盖新增 prefab、controller、配置和注册入口。

## 范围

**涉及：**

- Cocos 示例工程 UI 配置与控制器注册。
- 新增 `template-debug` prefab 与 `TemplateDebugUICtrl`。
- Home 页面与运行工具面板的入口调整。
- 示例工程集成校验脚本。
- 本 change 的 OSpec 文档与验证记录。

**不涉及：**

- 不修改 `RuntimeDiagnosticsModule` 的公开 API。
- 不重构核心框架模块、Asset/UI/Entity/Network/ObjectPool 诊断数据结构。
- 不把调试面板做成跨引擎通用 UI 组件；本轮只落 Cocos 示例工程范例。
- 不提交 Cocos 编辑器视图状态文件 `examples/cocos/cocos-start-template/profiles/v2/packages/scene.json`。

## 设计说明

### UI 类型

`template-debug` 使用 `Overlay` 层：

- 适合覆盖在 Home、Guide、Popup 之上用于排障。
- 使用 mask 阻断底层输入。
- 支持 ESC / 返回键 / 关闭按钮 / 遮罩关闭。
- 不强制 freeze 底层，避免诊断面板本身改变被观察对象的运行状态。

### 诊断数据

控制器在打开时主动创建或复用 `RuntimeDiagnosticsModule`，随后以约 0.5 秒间隔刷新：

- 顶部：模块数、section 数、issue 数、内存支持状态、采样序号。
- 左侧：Framework / Asset / UI / Entity / Network / ObjectPool / Memory / Issues 导航。
- 右侧：当前模块的 metrics 与关键明细摘要。

面板读取统一快照，不直接散落读取各模块内部状态，避免示例工程再次形成一套私有诊断协议。

### Prefab 策略

优先通过 Cocos MCP 创建或更新 `template-debug.prefab`。若当前 MCP 服务不可达，则从现有 `template-overlay.prefab` 派生最小 prefab，并由 controller 在运行时补齐布局节点。这样可以保证：

- prefab 可被 Cocos 解析。
- UI 仍通过框架配置绑定 controller。
- 后续 MCP 恢复后可以继续在编辑器内细化节点结构。

## 验收标准

- [ ] `template-debug` UI 已注册到 `TEMPLATE_UI_CONFIGS`，并通过 `openUICtrl(TEMPLATE_DEBUG_UI_ID)` 打开。
- [ ] Home 页面存在运行诊断入口，右上角工具面板和快捷键也能打开 Debug Overlay。
- [ ] Debug Overlay 使用 `RuntimeDiagnosticsModule.captureSnapshot()` 展示模块、资源、UI、Entity、Network、ObjectPool、内存和 issues 摘要。
- [ ] `scripts/check-cocos-start-template-integration.js` 覆盖新增 prefab、controller、UIID、prefabPath 和 component。
- [ ] OSpec 校验与示例工程集成校验通过。
