# 商业级 UI Cocos 第一轮试行实施方案

## 1. 文档目的

这份文档用于承接：

- [商业级 UI 框架设计规格](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-framework-spec.zh-CN.md)
- [商业级 UI 运行时协议扩展草案](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-runtime-protocol.zh-CN.md)

目标是把抽象设计收敛成 Cocos 第一轮可执行的实施切片，确保后续进入实现时：

- 改动范围可控
- starter 示例能直接承担验证职责
- 资源释放、UI 生命周期、跨组 modal 能在同一轮试行里闭环

## 2. 当前现状

当前 Cocos 侧已经具备这些基础：

- `bootstrapCocosFramework()` 已能装配 asset / ui / entity / network 模块
- bootstrap 目前只显式支持 `uiRoot`、`popupRoot`、`entityRoot`
- starter 示例已经自动创建：
  - `UIRoot`
  - `PopupRoot`
  - `OverlayRoot`
- `CocosAssetScopeComponent` 已可把节点资源绑定到 scope，并在节点销毁时自动释放
- `CocosUICtrlHelper` 已支持字符串 `ccclass` 配置

当前缺口：

- 没有 `HUDRoot / ToastRoot`
- 没有 `UIKind/Layer` 到 root/group 的统一映射
- 弹框遮罩仍由业务控制器自己绘制和绑定
- `PopupRoot` 对 `UIRoot` 只有视觉遮挡，没有框架级 modal 生命周期治理

## 3. 第一轮试行目标

第一轮只验证“可商业治理”的核心链路，不追求一次性做成最终形态。

本轮试行必须完成的验证目标：

1. Cocos 侧形成稳定的五层 root 语义
2. `UIShowConfig` 增量扩展后，starter 能不靠硬编码 group 继续打开页面和弹框
3. Popup 能通过框架级策略影响 Page/HUD，而不是只靠节点挡点击
4. 遮罩点击关闭、阻断输入、下层 pause 进入统一规则
5. 页面/弹框动态资源能继续落在现有 scope 释放链路里

## 4. 第一轮试行范围

### 4.1 涉及模块

- `src/ui`
- `adapter/cocos/ui`
- `adapter/cocos/bootstrap`
- `examples/cocos/cocos-start-template`
- `docs/project-usage-guide.zh-CN.md`

### 4.2 试行对象

- 页面样例：`StarterHomeUICtrl`
- 弹框样例：`StarterPopupUICtrl`
- 状态面板：当前 `FrameworkStatusPanel`

### 4.3 本轮不做

- Unity / Godot 同步实现
- 默认 screenshot freeze
- 通用 UI 转场系统
- 完整的 HUD/Toast 业务样例库

## 5. Root 与 Layer 试行方案

### 5.1 推荐 root 结构

`FrameworkRuntimeRoot`

- `EntityRoot`
- `AppCanvas`
- `PageRoot`
- `HUDRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`

### 5.2 第一轮兼容策略

为避免一次性改动太大，bootstrap 层需要支持双模式：

旧模式兼容：

- `uiRoot`
- `popupRoot`
- `entityRoot`

新模式推荐：

- `pageRoot`
- `hudRoot`
- `popupRoot`
- `overlayRoot`
- `toastRoot`
- `entityRoot`

兼容回退规则建议：

- `pageRoot` 未传时，回退到 `uiRoot`
- `hudRoot` 未传时，回退到 `pageRoot`
- `overlayRoot` 未传时，回退到 `popupRoot`
- `toastRoot` 未传时，回退到 `overlayRoot`

### 5.3 UIGroup / Layer 映射

建议在 Cocos 第一轮中建立固定映射：

- `Page` -> `PageGroup` -> `PageRoot`
- `HUD` -> `HUDGroup` -> `HUDRoot`
- `Popup` -> `PopupGroup` -> `PopupRoot`
- `Overlay` -> `OverlayGroup` -> `OverlayRoot`
- `Toast` -> `ToastGroup` -> `ToastRoot`

第一轮中，`groupName` 不再鼓励项目侧手填字符串，而是从 `UIShowConfig.layer` 推导。

## 6. Starter 示例迁移方案

### 6.1 `framework-entry.ts`

需要调整为创建五层 root：

- `PageRoot`
- `HUDRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`

并将当前状态面板临时归入：

- 第一轮建议放 `OverlayRoot`

原因：

- 状态面板是强调“永远在最上层可观察”
- 第一轮先避免让 HUD 和状态面板职责混在一起

### 6.2 `starter-config.ts`

当前只配置：

- `bundleName`
- `prefabPath`
- `component`

第一轮建议新增字段：

- 首页：
  - `uiKind: "page"`
  - `layer: "Page"`
- 弹框：
  - `uiKind: "popup"`
  - `layer: "Popup"`
  - `maskPolicy.enabled = true`
  - `modalPolicy.enabled = true`
  - `modalPolicy.pauseBelow = true`
  - `modalPolicy.suspendHeavyEffectsBelow = true`
  - `closePolicy.closeOnMaskTap = true`

### 6.3 `StarterHomeUICtrl`

第一轮目标：

- 不再主动依赖 `STARTER_POPUP_GROUP_NAME`
- 改为通过新的 open options 或 layer 推导来打开 popup
- 补充对“被 popup 覆盖”的响应示例

建议增加示例行为：

- `onPause()` 中暂停首页演示逻辑
- `onCoveredByModal()` 中把首页切到降载态

### 6.4 `StarterPopupUICtrl`

当前问题：

- 根节点同时承担遮罩、面板、点击关闭
- 点弹框任意位置都会关闭

第一轮改造目标：

- 根节点只作为 popup 容器
- 统一拆出 `Mask` 节点
- 统一拆出 `Panel` 节点
- 关闭行为只绑在 `Mask`
- `Panel` 内点击不关闭

## 7. Popup 遮罩与交互规范

### 7.1 节点结构规范

Popup prefab 建议统一为：

- `PopupRoot`
  - `Mask`
  - `Panel`
  - `Content`

规范要求：

- `Mask` 铺满全屏
- `Mask` 负责阻断输入
- `Mask` 根据 `closePolicy.closeOnMaskTap` 决定是否触发关闭
- `Panel` 不负责关闭 popup

### 7.2 第一轮实现边界

第一轮不强制框架生成完整通用弹框 prefab，但需要：

- 由 Cocos adapter 提供标准 mask 初始化能力
- 让示例弹框使用标准节点结构
- 明确项目侧后续必须遵循该结构

## 8. 跨组 Modal 试行方案

### 8.1 第一轮调度范围

第一轮只处理最关键场景：

- `Popup` 影响 `Page` 和 `HUD`
- `Overlay` 影响 `Page/HUD/Popup`

### 8.2 第一轮行为规则

当顶层 `Popup` 打开时：

- `Page`：
  - 收到 modal cover
  - 默认 pause update
  - 默认 suspend heavy effects
- `HUD`：
  - 收到 modal cover
  - 默认不隐藏
  - 是否 pause 由具体 policy 决定

当顶层 `Overlay` 打开时：

- `Page/HUD/Popup`：
  - 默认全部 covered
  - 默认 pause
  - 默认阻断输入

### 8.3 第一轮不做

- 多个 popup 对多个下层 layer 的复杂优先级合并策略
- 页面静态截图替身
- 多模态叠层的可视化调试面板

## 9. 资源释放挂点方案

### 9.1 现有基础

当前已经有：

- `ui-session scope`
- `CocosAssetScopeComponent`
- 节点销毁自动 `disposeNodeAssetScope`

这意味着第一轮不需要重做资源系统，只需要把试行 UI 正确挂到现有 ownership 模型里。

### 9.2 第一轮规则

- 页面 prefab 根节点建议默认挂 `CocosAssetScopeComponent`
- 弹框 prefab 根节点建议默认挂 `CocosAssetScopeComponent`
- 弹框运行时动态加载资源：
  - 优先绑定到 popup 根节点 scope
- 页面运行时动态加载资源：
  - 优先绑定到 page 根节点 scope

### 9.3 关闭与释放顺序

Popup/Page 关闭时：

1. `ui-session scope` 释放
2. 节点级 scope 释放其持有资源
3. 控制器进入 recycle / unspawn

目标是保持当前框架已有的资源释放方向，不引入第二套 keeper 模式。

## 10. Cocos Bootstrap 扩展建议

### 10.1 `CocosFrameworkBootstrapOptions`

建议新增可选字段：

- `pageRoot?: Node`
- `hudRoot?: Node`
- `overlayRoot?: Node`
- `toastRoot?: Node`

建议新增 group 名可选项：

- `pageGroupName?: string`
- `hudGroupName?: string`
- `overlayGroupName?: string`
- `toastGroupName?: string`

### 10.2 兼容原则

- `uiRoot/uiGroupName` 继续保留
- 若只传旧字段，则自动映射成 `pageRoot/pageGroupName`
- 不强制项目组一次性升级旧接入代码

## 11. 第一轮验收口径

Task 4 完成后，进入实现前应满足：

1. starter root 结构、group 映射、示例 UI 归类都已经定死
2. popup mask 节点结构与关闭策略已经定死
3. Page/HUD 被 Popup 覆盖时的默认行为已经定死
4. 资源释放挂点与现有 scope 体系已经对齐
5. bootstrap 扩展范围与兼容策略已经定死

## 12. 进入 Task 5 的建议顺序

建议实现顺序固定为：

1. 扩展 `UIShowConfig` / `IUICtrlCreateContext`
2. 扩展 `CocosFrameworkBootstrapOptions`
3. 建立 layer -> group/root 映射
4. 增加 `UIModalCoordinator`
5. 改 starter 示例
6. 补 usage guide 与回归验证

这样可以先打通协议，再打通适配层，最后再收口示例工程和文档。

对应的文件级拆解详见：

- [商业级 UI Task 5 文件级实施切片](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-task5-implementation-slices.zh-CN.md)
