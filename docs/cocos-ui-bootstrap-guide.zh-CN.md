# Cocos UI 接入指南

本文只回答 Cocos 项目接入 `fl-framework` UI 时最容易踩坑的几个问题：

- UI 根节点应该怎么分层
- `uiCamera` 应该放在哪里
- 业务层如何获取 `uiCamera`
- `FreezeRoot` 在哪里最合适
- 示例工程当前的标准接法是什么

## 1. 推荐的运行时结构

在 Cocos 项目里，建议把 UI 运行时根节点稳定为以下顺序：

1. `PageRoot`
2. `HUDRoot`
3. `FreezeRoot`
4. `PopupRoot`
5. `OverlayRoot`
6. `ToastRoot`

建议全部挂在同一个 `Canvas` 下面。

其中：

- `PageRoot`：全屏页面，如首页、主城、背包、章节页
- `HUDRoot`：常驻叠加层，如货币栏、战斗 HUD、快捷入口
- `FreezeRoot`：技术层，不承载业务 UI，只承载 freeze 替身
- `PopupRoot`：强交互弹窗，如确认框、奖励弹窗、活动弹窗
- `OverlayRoot`：高优先级覆盖层，如新手引导、状态阻断、全局浮层
- `ToastRoot`：弱交互提示层，如短提示、飘字

## 2. `uiCamera` 的职责边界

在当前框架实现里，Cocos 项目的 `uiCamera` 应由框架适配层负责，而不是由业务场景脚本自己造。

原因很简单：

- `uiCamera` 是引擎渲染接线，不是业务流程配置
- 它和 `Canvas`、`UI_2D` 图层、正交高度、清屏标记强相关
- 如果每个业务场景都手工创建，很容易出现 3D 场景下 UI 不显示、图层错乱、重复相机、相机参数不一致

所以推荐做法是：

- 业务只负责准备 `Canvas + 各层 Root`
- 框架在 `bootstrapCocosFramework()` 时自动查找 `Canvas`
- 若未显式传入 `uiCamera`，框架默认自动创建并绑定 `UICamera`

相关实现：

- [cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

## 3. 框架当前的 `uiCamera` 行为

### 3.1 默认行为

`bootstrapCocosFramework()` 会按以下顺序向上查找 `Canvas`：

- `pageRoot`
- `hudRoot`
- `popupRoot`
- `overlayRoot`
- `toastRoot`
- `uiRoot`

找到 `Canvas` 后：

- 如果业务显式传入了 `uiCamera`，框架直接复用并绑定
- 如果业务显式传入 `uiCamera: null`，框架不接管 UI 相机
- 如果未传，且 `autoCreateUICamera !== false`，框架会自动创建 `UICamera`

默认自动创建参数：

- `nodeName = "UICamera"`
- `priority = 100`
- `visibility = Layers.BitMask.UI_2D`
- `clearFlags = Camera.ClearFlag.DEPTH_ONLY`
- `projection = ORTHO`
- `near = 1`
- `far = 2000`

### 3.2 为什么 3D 场景特别需要它

如果项目主场景是 3D，相机链路通常不会天然覆盖 `UI_2D`。

这时候如果没有正确绑定 `Canvas.cameraComponent`：

- UI 可能完全不显示
- 或者显示顺序异常
- 或者不同页面各自造一台 UI 相机，最终变成渲染配置失控

因此，对 3D 场景来说：

- `Canvas` 是 UI 宿主
- `uiCamera` 是 UI 渲染入口
- 这两者的接线应该归框架统一收口

## 4. 业务如何获取 `uiCamera`

框架已经开放两种拿法。

### 4.1 从 context 直接取

```ts
const context = bootstrapCocosFramework(...);
const uiCamera = context.uiCamera;
```

### 4.2 用 helper 取

```ts
import { getCocosFrameworkUICamera } from "fl-framework";

const uiCamera = getCocosFrameworkUICamera(context);
```

适用场景：

- 挂业务后处理特效到 UI 相机
- 调试 UI 渲染链路
- 需要读取相机节点名、优先级、可见层

不建议业务做的事情：

- 手动覆盖框架已绑定的 `Canvas.cameraComponent`
- 在场景里再额外造第二套默认 `UICamera`

## 5. 推荐接法

```ts
bootstrapCocosFramework({
  uiRoot: pageRoot,
  hudRoot,
  popupRoot,
  overlayRoot,
  toastRoot,
  uiFreezeRoot: freezeRoot,
  entityRoot,
  uiConfigs,
  entityPrefabs
});
```

如果业务要自带相机，也可以：

```ts
bootstrapCocosFramework({
  uiRoot: pageRoot,
  hudRoot,
  popupRoot,
  overlayRoot,
  toastRoot,
  entityRoot,
  uiConfigs,
  entityPrefabs,
  uiCamera: projectUICamera
});
```

如果当前项目明确不希望框架接管：

```ts
bootstrapCocosFramework({
  uiRoot: pageRoot,
  entityRoot,
  uiConfigs,
  entityPrefabs,
  uiCamera: null
});
```

## 6. 示例工程当前状态

仓库内 `examples/cocos/cocos-start-template` 已按这个方向收口：

- 示例工程只负责准备 `CanvasRoot + 各层 Root`
- 不再自己手写 `ensureUICamera()`
- `uiCamera` 由框架 bootstrap 自动创建并绑定
- 状态面板会直接显示当前 `uiCamera` 绑定状态

相关文件：

- [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/framework-entry.ts)
- [template-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/template-config.ts)

## 7. 实际项目落地建议

建议按这个顺序接：

1. 先把 `Canvas` 下的 `Page/HUD/Freeze/Popup/Overlay/Toast` 根节点搭好
2. 再把 `bootstrapCocosFramework()` 指向这些根节点
3. 启动后先确认状态面板里 `UI Camera: 已绑定`
4. 再验证首页、Popup、Overlay、Toast 的层级和关闭优先级
5. 最后再接业务自定义相机后处理或 UI 特效

如果你后面要继续把这个方案推广到真实项目，建议下一步补：

- [cocos-ui-prefab-structure-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-ui-prefab-structure-guide.zh-CN.md)
- 一份“Popup / Overlay / Toast 的交互规范”
- 一份“3D 场景 UI 渲染与后处理接线清单”
