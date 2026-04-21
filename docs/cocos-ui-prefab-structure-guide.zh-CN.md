# Cocos UI 预制体结构规范

本文面向 `fl-framework` 的 Cocos 项目接入，目标不是讨论“能不能跑”，而是统一一套商业项目可长期维护的 UI 预制体结构。

它重点回答四类问题：

- 全屏页面、弹窗、覆盖层、Toast 分别应该怎么搭
- 哪些节点负责交互，哪些节点只负责承载内容
- 这些结构如何映射到 `UIShowConfig` 与运行时策略
- `cocos-start-template` 当前示例工程采用了什么标准写法

## 1. 总体原则

推荐把 UI 预制体拆成三层职责：

1. 根节点：只负责挂载控制器、承接运行时配置、进入正确 UI Root
2. 交互节点：只负责遮罩、点击拦截、返回键关闭链等交互语义
3. 内容节点：只负责布局、动效、文本、按钮、列表等业务显示

不要把“遮罩点击关闭”“面板内容承载”“全屏输入拦截”全部堆在同一个根节点上。商业项目后期一旦叠加引导、截图 freeze、半透明遮罩和转场，这种混写会很快失控。

## 2. UI 层级映射

推荐统一使用 `UIShowConfig.layer` 决定运行时层级，而不是业务自己硬编码 Group 名称。

常用映射如下：

- `Page`：全屏页面，进入 `PageRoot`
- `HUD`：常驻叠加层，进入 `HUDRoot`
- `Popup`：强交互弹窗，进入 `PopupRoot`
- `Overlay`：高优先级覆盖层，进入 `OverlayRoot`
- `Toast`：短提示层，进入 `ToastRoot`

如果项目启用了 `freezeBelow`，建议额外准备 `FreezeRoot`，专门承载冻结替身，不要混放业务 UI。

## 3. Page 推荐结构

推荐结构：

```text
PageRoot
└─ HomePage
   ├─ Bg
   ├─ Content
   ├─ TopBar
   ├─ SafeArea
   └─ EffectAnchor
```

规则建议：

- `HomePage` 根节点挂 `CocosUICtrl` 子类
- Page 根节点不默认自带 `Mask`
- 背景、内容、特效锚点、常驻按钮分层放置，不要全塞进一个 `Content`
- 需要响应“被模态覆盖”时，优先在控制器里处理 `onCoveredByModal / onUncoveredByModal`
- 需要降载时，优先在控制器里处理 `onSuspendHeavyEffects / onResumeHeavyEffects`

适合 Page 的策略组合：

- `layer = Page`
- 一般不需要 `maskPolicy`
- 通常不自己抢占 `ESC / Back`

`cocos-start-template` 参考：

- [template-home-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts)

## 4. Popup 推荐结构

推荐结构：

```text
PopupRoot
└─ RewardPopup
   ├─ Mask
   └─ Panel
      └─ Content
         ├─ Title
         ├─ Body
         ├─ ButtonGroup
         └─ CloseButton
```

职责边界：

- `Mask`：负责半透明背景、点击关闭、输入拦截
- `Panel`：负责弹窗外框、动画挂点、BlockInputEvents
- `Content`：负责真正业务内容
- `CloseButton`：属于内容交互的一部分，不要反向承担遮罩职责

推荐策略：

- `layer = Popup`
- `maskPolicy.enabled = true`
- `closePolicy.allowManualClose = true`
- `closePolicy.closeOnBack = true`
- `modalPolicy.pauseBelow = true`
- `modalPolicy.suspendHeavyEffectsBelow = true`
- 根据项目能力决定是否启用 `freezeBelow`

注意事项：

- 点击遮罩是否关闭，应由 `maskPolicy + closePolicy` 驱动，不要在项目里再手写第二套逻辑
- 面板内容区不应透传到遮罩关闭
- 如果弹窗不可手动关闭，应明确关闭 `allowManualClose`

`cocos-start-template` 参考：

- [template-popup-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/template-popup-ui-ctrl.ts)

## 5. Overlay 推荐结构

推荐结构：

```text
OverlayRoot
└─ GuideOverlay
   ├─ Mask
   └─ Panel
      └─ Content
         ├─ Title
         ├─ GuideArea
         └─ Hint
```

适用场景：

- 全局引导
- 强阻断状态
- 高优先级活动提示
- 需要覆盖 Popup 的全局浮层

推荐策略：

- `layer = Overlay`
- `modalPolicy.affectLayers` 至少覆盖 `Page / HUD / Popup`
- `modalPolicy.pauseBelow = true`
- `modalPolicy.suspendHeavyEffectsBelow = true`
- 根据需求决定是否启用 `freezeBelow`

注意事项：

- Overlay 的关闭优先级应高于 Popup
- 如果点击半透明背景允许关闭，继续沿用 `Mask + closePolicy`，不要写特判
- 如果 Overlay 是强引导不可关闭，就禁用手动关闭，而不是删掉遮罩节点

`cocos-start-template` 参考：

- [template-overlay-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/template-overlay-ui-ctrl.ts)

## 6. Toast 推荐结构

推荐结构：

```text
ToastRoot
└─ ToastMessage
   └─ ToastPanel
      └─ MessageLabel
```

规则建议：

- Toast 不建议挂遮罩
- Toast 不建议进入模态关闭链
- Toast 只负责短时展示，生命周期由计时器或队列控制
- 多条 Toast 如需排队，优先由业务 Toast 服务统一调度，而不是互相感知

推荐策略：

- `layer = Toast`
- 不配置 `maskPolicy`
- 不抢占 `ESC / Back`
- 不影响下层 Page / Popup / Overlay

`cocos-start-template` 参考：

- [template-toast-ui-ctrl.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/ui/template-toast-ui-ctrl.ts)

## 7. 节点命名建议

推荐统一这批名字，方便编辑器排查、运行时补结构、以及后续自动化工具识别：

- `Mask`
- `Panel`
- `Content`
- `TitleLabel`
- `SubtitleLabel`
- `BodyLabel`
- `HintLabel`
- `CloseButton`
- `EffectAnchor`

同类界面尽量不要一套叫 `BgMask`、另一套叫 `Cover`、第三套叫 `Shade`。命名一旦发散，后续做运行时兜底、预制体检查、批量替换都会很痛苦。

## 8. 与策略字段的映射关系

结构规范和运行时策略要对应起来，建议按下面理解：

- `layer`
  - 决定界面最终进入哪个 UI Root
- `maskPolicy`
  - 决定是否需要遮罩、遮罩视觉样式、遮罩点击能力
- `closePolicy`
  - 决定是否允许手动关闭、是否响应 `ESC / Back`
- `modalPolicy`
  - 决定是否影响下层页面、是否暂停、是否挂起重特效、是否进入 freeze

结论很简单：

- 预制体结构决定“节点怎么摆”
- 运行时策略决定“界面怎么行为”

不要把策略写死在预制体层级里，也不要完全依赖控制器临时拼节点去补所有结构问题。

## 9. Freeze 替身的边界

Freeze 替身不是业务 Popup，也不是 Page 的另一个预制体版本。

建议把它看成运行时技术层产物：

- 挂在 `FreezeRoot`
- 由框架或 adapter backend 创建
- 只负责在下层 Page 暂停时提供一个可见替身
- 会跟随 freeze session 生命周期一起创建和销毁

`cocos-start-template` 当前使用的参考实现：

- [template-ui-freeze-display-factory.ts](/E:/project/cocos/workspace/godmud/fl-framework/examples/cocos/cocos-start-template/assets/scripts/services/template-ui-freeze-display-factory.ts)

## 10. 项目落地建议

如果你准备把这套规范搬到真实项目，建议按这个顺序推进：

1. 先把 `Page/HUD/Freeze/Popup/Overlay/Toast` 六层 Root 固定下来
2. 再统一预制体节点命名和职责拆分
3. 再把关闭策略、遮罩策略、modal 策略从“散落在脚本里”收口到 `UIShowConfig`
4. 最后再补自动化校验，比如预制体结构检查、命名检查、层级检查

这样推进的好处是，后面无论你是继续做商业化弹窗体系、引导系统、截图 freeze，还是接 3D 场景 UI 相机链路，都不会推翻前面已经落地的结构。
