# 商业级 UI 框架设计规格

## 1. 目标

为 `fl-framework` 定义一套适合商业项目、跨引擎可扩展、并能先在 Cocos 试行的 UI 治理方案。

这套方案要解决的不是“能不能打开一个界面”，而是下面这些长期问题：

- 页面、HUD、弹框、Overlay 的职责如何稳定划分
- 弹框遮罩、点击遮罩关闭、阻断下层输入如何统一
- 弹框覆盖全屏页面时，下层应该 pause、hide、静态化还是截图冻结
- UI 生命周期和资源释放如何对齐
- Cocos 先落地后，Unity / Godot 如何沿用同一套协议

## 2. 市面主流方案对比

### 2.1 Unreal CommonUI

CommonUI 的核心思想不是“每个 Widget 自己管自己”，而是：

- 按职责维护多层 stack
- 最上层 activatable widget 拥有当前输入焦点
- layer 与 stack 是运行时协议，不是业务约定

可借鉴点：

- 以 layer/stack 为一等公民
- 顶层 UI 的输入权与下层 UI 的状态转换必须由框架统一调度

不直接照搬点：

- CommonUI 和 Unreal 输入系统绑定较深，不能原样迁移到跨引擎 TS 框架

### 2.2 FairyGUI

FairyGUI 在商业项目里很成熟，原因不是因为它“美术友好”，而是它对弹框模型定义得非常明确：

- `Window`
- `Popup`
- `ModalLayer`
- 点击空白关闭、遮罩层、等待层都有稳定范式

可借鉴点：

- 弹框必须是框架一级能力
- 遮罩、关闭策略、输入阻断不能分散在每个 prefab 的业务代码里

不直接照搬点：

- FairyGUI 是完整 UI 系统，本框架只能吸收交互模型，不能强绑定其资源体系

### 2.3 UnityGameFramework / 类 GameFramework UIGroup

这类框架的强项在于：

- `UIGroup` 管理同组栈
- 新界面压住旧界面时，有稳定的 `pauseCoveredUIForm` 语义
- 对“页面复用 + 逻辑暂停”这件事有较成熟实践

可借鉴点：

- 当前框架已有类似能力，应继续保留
- “被覆盖是否暂停”是必须保留的基础策略

不足点：

- 只解决“同组内”问题，不天然解决跨组 modal 治理

### 2.4 Unity Addressables / Cocos Asset Manager

这两类方案虽然不直接定义 UI 层级，但定义了 UI 资源生命周期最重要的边界：

- 资源的加载和释放必须有可追溯的句柄/引用关系
- 生命周期必须能和界面实例、界面会话、页面范围绑定

可借鉴点：

- UI 资源释放不能完全靠手工 `release`
- 应结合 scope 与引用计数设计

### 2.5 结论

市面成熟方案最终都在做同一件事：

1. 明确 UI 类型
2. 明确 UI 层级职责
3. 明确 top-most / modal / input ownership
4. 明确资源生命周期与实例生命周期的绑定关系

因此本框架的最佳方向不是照抄某个单体框架，而是组合它们的稳定共识。

## 3. 本框架的目标模型

### 3.1 UI 类型

统一定义五类 UI：

- `Page`
  - 全屏页面
  - 登录、大厅、背包、主城、战斗页
- `HUD`
  - 常驻前台信息
  - 资源条、战斗 HUD、摇杆、小地图
- `Popup`
  - 弹框
  - 确认框、奖励窗、二级面板
- `Overlay`
  - 最顶层系统接管界面
  - Loading、断线重连、强引导、全屏拦截
- `Toast`
  - 弱提示
  - 飘字、提示条、气泡

### 3.2 Layer 设计

推荐固定层级：

1. `PageRoot`
2. `HUDRoot`
3. `PopupRoot`
4. `OverlayRoot`
5. `ToastRoot`

原则：

- layer 只表达渲染与交互职责
- 不按业务模块拆分 group
- 业务界面通过 `uiKind/layer` 入栈，而不是各自创建新 group

### 3.3 Stack 模型

- 每个 layer 内部仍保留现有 `UIGroup` 栈模型
- `PageRoot` 顶层 page 是当前主页面
- `PopupRoot` 支持多层 popup 叠加
- `OverlayRoot` 默认高优先级拦截
- `ToastRoot` 默认不影响下层输入

## 4. Modal 治理模型

### 4.1 为什么不能只靠当前 group refresh

当前框架的 `cover/pause/resume/uncover` 只对“同一个 group 内部”有效。  
而商业项目里最常见的场景是：

- `PopupRoot` 盖住 `PageRoot`
- `OverlayRoot` 盖住 `PageRoot + HUDRoot + PopupRoot`

所以必须增加“跨组 modal 调度”。

### 4.2 ModalPolicy

每个 UI，尤其是 `Popup/Overlay`，需要一个统一策略：

- `mask.enabled`
- `mask.opacity`
- `mask.blockInput`
- `closeOnMaskTap`
- `affectLayers`
- `pauseBelow`
- `hideBelow`
- `suspendHeavyEffectsBelow`
- `freezeBelow`

建议默认规则：

- `Popup`
  - 默认有遮罩
  - 默认阻断下层输入
  - 默认不截图冻结
  - 默认只 pause 指定下层，不 hide
- `Overlay`
  - 默认强拦截
  - 默认阻断所有下层输入
- `Toast`
  - 默认无遮罩
  - 默认不阻断输入

### 4.3 点击遮罩关闭

不能全局一刀切。

推荐规则：

- 确认框、付费框、奖励确认框：`closeOnMaskTap = false`
- 轻预览、筛选面板、普通浮层：`closeOnMaskTap = true`

并且关闭事件必须绑定到标准 mask 节点，而不是整个根节点。

## 5. 生命周期语义

当前接口有这些方法：

- `onInit`
- `onShow`
- `onClose`
- `onRecycle`
- `onPause`
- `onResume`
- `onCover`
- `onUncover`
- `onActive`
- `onUpdate`

问题在于：

- `onInit` 很容易被误解为“只执行一次”
- 但对象池复用下，它并不天然等价于一次性构造

建议后续实施时做语义整理：

- 保留兼容接口
- 新增或内部约定更明确的语义层

推荐语义：

- `onCreateOnce`
  - 实例首次创建，仅一次
- `onOpen`
  - 每次从关闭态进入显示链路
- `onShow`
  - 实际显示到前台
- `onCover`
  - 被同层或跨层 modal 覆盖
- `onPause`
  - 停止逻辑更新
- `onResume`
  - 从暂停恢复
- `onClose`
  - 退出显示链路
- `onRecycle`
  - 进入对象池回收

第一轮不一定要完全改 public API，但内部协议必须按这个方向治理。

## 6. 下层页面的性能策略

### 6.1 默认策略

默认不做截图冻结。

原因：

- 截图冻结链路复杂
- 占显存
- 需要处理分辨率、旋转、相机和动态资源同步问题
- 对多数 2D 页面收益有限

### 6.2 推荐的三档策略

第一档，默认：

- 保留下层真实页面
- 阻断输入
- 根据 policy 决定是否 pause update

第二档，中阶优化：

- 不截图
- 通知下层页面挂起重动画、重特效、视频、轮询

第三档，高阶优化：

- 仅对极重页面启用静态化或截图冻结
- 必须作为可选能力，不作为默认路径

### 6.3 本框架第一轮取舍

第一轮只做：

- `pauseBelow`
- `suspendHeavyEffectsBelow`
- 可选 `hideBelow`

第一轮不做：

- 默认 screenshot freeze
- 自动快照缓存系统

### 6.4 Screenshot Freeze 的框架边界

`screenshot freeze` 不应直接定义成某个 adapter 私有 helper 的能力，而应定义为框架层可选能力。

推荐边界：
- 框架层定义 `IUIFreezeBackend`、capability、request、session 等协议。
- `UIModule` 及后续 `UIFreezeCoordinator` 只消费抽象，不直接依赖引擎对象。
- adapter 层负责实现具体截图、替身节点创建与临时资源释放。
- 不支持该能力的引擎可以不注入 backend，运行时自动回退到 `pauseBelow + suspendHeavyEffectsBelow`。

这意味着 `freezeBelow` 的语义应该明确为：
- 允许进入 freeze 候选流程。
- 不代表运行时一定会执行截图。
- 当 backend 缺失、不支持或执行失败时，框架必须安全回退。

## 7. 与资源释放机制的对齐

UI 生命周期必须与 asset scope 对齐，而不是互相独立。

推荐边界：

- `ui-instance scope`
  - 绑定实例级资源
- `ui-session scope`
  - 绑定一次打开/关闭周期内的动态资源
- 节点级 scope 组件
  - 绑定界面节点及其动态加载资源

对于 Cocos：

- 继续复用 `CocosAssetScopeComponent`
- Popup/Page/HUD 节点都应该能自然挂到 scope 体系内
- UI 关闭时应优先释放 session scope，再由节点级引用计数回收剩余资源

## 8. Cocos 第一轮试行范围

### 8.1 试行目标

以 `examples/cocos/cocos-start-template` 为第一轮试行工程，验证：

- layer 模型
- Popup modal 模型
- 遮罩与关闭策略
- Page 被 Popup 覆盖时的 pause/suspend 逻辑
- 资源释放与 UI scope 联动

### 8.2 试行内容

- 将 starter 示例标准化为 `Page/HUD/Popup/Overlay/Toast` 语义
- 统一遮罩节点与遮罩点击行为
- 给 `UIShowConfig` 增加扩展配置
- 增加跨组 modal 调度能力
- 更新 starter 文档与用法

### 8.3 非目标

- 不在第一轮处理 Unity/Godot 运行时实现
- 不在第一轮引入截图冻结
- 不在第一轮做复杂动画框架或转场系统

## 9. 推荐的实施顺序

1. 先落设计规格与 queued change
2. 激活 change 后先扩展配置协议与生命周期语义，详见 [商业级 UI 运行时协议扩展草案](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-runtime-protocol.zh-CN.md)
3. 再做 Cocos 适配层试行，详见 [商业级 UI Cocos 第一轮试行实施方案](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-cocos-trial-plan.zh-CN.md)
4. 最后补文档、测试与回归

## 10. 最终设计结论

本框架最适合走的商业化路径是：

- 用 `UIKind + Layer + Stack + ModalPolicy + AssetScope` 作为统一协议
- 以 Cocos 为第一试行引擎
- 先做 pause/suspend 级治理，不默认引入 screenshot freeze
- 若后续启用 freeze，必须通过框架层 backend 抽象接入，而不是让 UI 核心直接依赖引擎实现
- 保留 Unity / Godot 的后续对齐接口

这套方案比“每个项目自己画遮罩、自己绑点击、自己决定是否暂停下层”的方式更稳定，也更符合商业项目长期维护的要求。

## 11. 外部参考链接

- Unreal CommonUI 设计指南  
  https://dev.epicgames.com/documentation/en-us/unreal-engine/design-guidelines-for-using-commonui-in-unreal-engine
- Unreal `CommonActivatableWidgetStack` 参考  
  https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/CommonActivatableWidgetStack.html
- Unity Addressables 内存管理  
  https://docs.unity.cn/Packages/com.unity.addressables@1.16/manual/MemoryManagement.html
- Unity Addressables 概览  
  https://docs.unity.cn/Packages/com.unity.addressables@1.20/manual/AddressableAssetsOverview.html
- Cocos Creator 资源释放  
  https://docs.cocos.com/creator/3.8/manual/en/asset/release-manager.html
- Cocos Creator Asset Manager 概述  
  https://docs.cocos.com/creator/3.8/manual/en/asset/asset-manager.html
- FairyGUI `GRoot` / popup / modal 相关 API  
  https://fairygui.com/api/html/01e277f4-81ef-f6bc-4707-3eac8232582a.htm
- FairyGUI `Window.ShowModalWait`  
  https://fairygui.com/api/html/6ae3fba8-32e1-023d-b068-32ef2b1becf8.htm
- UnityGameFramework 仓库  
  https://github.com/EllanJiang/UnityGameFramework
