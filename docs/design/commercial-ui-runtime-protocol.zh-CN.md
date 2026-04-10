# 商业级 UI 运行时协议扩展草案

## 1. 文档目的

这份文档用于承接 [商业级 UI 框架设计规格](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-framework-spec.zh-CN.md)，把“设计方向”进一步收敛为可实现的运行时协议。

目标不是直接改动代码，而是先回答下面几个实现前必须定死的问题：

- `UIShowConfig` 应该增加哪些字段
- `UIModule.openUICtrl()` 应该如何兼容扩展
- 跨组 modal 生命周期应该由谁调度
- `IUICtrl` 生命周期如何在不立刻打破兼容的前提下升级
- Cocos 第一轮试行时，哪些能力进入正式协议，哪些只保留为扩展点

## 2. 设计原则

### 2.1 增量扩展，不推翻现有入口

当前入口已经广泛使用：

- `UIShowConfig`
- `IUICtrl`
- `IUICtrlCreateContext`
- `IUIModule.openUICtrl(UIID, uiGroupName, userData?, pauseCoveredUIForm?)`

第一轮协议扩展不应该直接删除这些入口，而应该：

- 保留兼容字段
- 新增可选扩展字段
- 提供新入口，但不立刻废弃旧入口

### 2.2 把“业务约定”升级为“框架协议”

现在很多关键能力还停留在约定层：

- 某个 group 是页面层还是弹框层
- 弹框有没有遮罩
- 是否点背景关闭
- 弹框盖住页面时下层要不要 pause

协议扩展的目标，是把这些信息正式写进配置与运行时上下文。

### 2.3 第一轮只做可稳定落地的协议

第一轮协议只纳入：

- UI 类型
- layer 语义
- modal 语义
- mask / close policy
- 下层 pause / suspend / hide 策略
- 生命周期语义修订方案

第一轮不纳入默认协议：

- screenshot freeze 的默认实现
- 复杂转场系统
- 通用动画编排系统

## 3. 协议对象总览

建议新增或扩展以下对象：

### 3.1 `UIKind`

```ts
export type UIKind = "page" | "hud" | "popup" | "overlay" | "toast";
```

用途：

- 定义 UI 的语义类型
- 驱动默认 layer、modal 策略与生命周期治理

### 3.2 `UILayerName`

```ts
export type UILayerName =
    | "Page"
    | "HUD"
    | "Popup"
    | "Overlay"
    | "Toast";
```

用途：

- 定义框架级 layer 名称
- 与具体引擎的 root node / group name 建立映射

### 3.3 `UIMaskPolicy`

```ts
export interface UIMaskPolicy {
    enabled?: boolean;
    opacity?: number;
    color?: string;
    blockInput?: boolean;
    closeOnMaskTap?: boolean;
}
```

用途：

- 标准化弹框遮罩
- 统一“遮罩是否阻断输入、是否点背景关闭”

### 3.4 `UIModalPolicy`

```ts
export interface UIModalPolicy {
    enabled?: boolean;
    affectLayers?: UILayerName[];
    pauseBelow?: boolean;
    hideBelow?: boolean;
    suspendHeavyEffectsBelow?: boolean;
    freezeBelow?: boolean;
}
```

用途：

- 定义当前 UI 对下层 layer 的影响
- 为跨组 modal 调度器提供直接输入

### 3.5 `UIClosePolicy`

```ts
export interface UIClosePolicy {
    allowManualClose?: boolean;
    closeOnMaskTap?: boolean;
    closeOnBackKey?: boolean;
    closeOnEscapeKey?: boolean;
}
```

用途：

- 把关闭行为从业务层事件绑死，提升为标准配置

### 3.6 `UIRuntimeFeatures`

```ts
export interface UIRuntimeFeatures {
    persistent?: boolean;
    singleton?: boolean;
    allowStack?: boolean;
    keepAliveWhenCovered?: boolean;
    consumeInput?: boolean;
}
```

用途：

- 表达一些 UI 的常见运行时特征
- 避免未来再在 `userData` 里塞运行时开关

## 4. `UIShowConfig` 扩展方案

### 4.1 当前形态

当前 [ui-show-config.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-show-config.ts) 只有：

```ts
export interface UIShowConfig {
    bundleName: string;
    prefabPath: string;
}
```

这只能解决“资源从哪里加载”，无法表达“这个 UI 在运行时应该怎么被治理”。

### 4.2 建议扩展形态

建议扩展为：

```ts
export interface UIShowConfig {
    bundleName: string;
    prefabPath: string;

    uiKind?: UIKind;
    layer?: UILayerName;

    maskPolicy?: UIMaskPolicy;
    modalPolicy?: UIModalPolicy;
    closePolicy?: UIClosePolicy;
    runtimeFeatures?: UIRuntimeFeatures;

    defaultPauseCoveredUIForm?: boolean;
}
```

### 4.3 字段说明

- `uiKind`
  - UI 语义类型
  - 用于推导默认行为
- `layer`
  - 指定运行时 layer
  - 不再要求业务层手工传 `uiGroupName`
- `maskPolicy`
  - 仅对 `popup/overlay` 生效
- `modalPolicy`
  - 当前 UI 是否影响下层 layer
- `closePolicy`
  - 框架级关闭规则
- `runtimeFeatures`
  - 非渲染、非资源类的运行时特征
- `defaultPauseCoveredUIForm`
  - 与当前 `pauseCoveredUIForm` 兼容

### 4.4 默认值规则

建议规则：

- `page`
  - `layer = "Page"`
  - `modalPolicy.enabled = false`
- `hud`
  - `layer = "HUD"`
  - `modalPolicy.enabled = false`
- `popup`
  - `layer = "Popup"`
  - `maskPolicy.enabled = true`
  - `maskPolicy.blockInput = true`
  - `modalPolicy.enabled = true`
  - `modalPolicy.pauseBelow = true`
  - `modalPolicy.suspendHeavyEffectsBelow = true`
- `overlay`
  - `layer = "Overlay"`
  - `maskPolicy.enabled = true`
  - `modalPolicy.enabled = true`
  - `modalPolicy.pauseBelow = true`
- `toast`
  - `layer = "Toast"`
  - `maskPolicy.enabled = false`
  - `modalPolicy.enabled = false`

## 5. `IUICtrlCreateContext` 扩展方案

### 5.1 当前形态

当前 [i-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/i-ui-ctrl-helper.ts) 里的 `IUICtrlCreateContext` 只携带：

- `UIID`
- `uiCtrlAssetName`
- `bundleName`
- `prefabPath`

### 5.2 建议扩展

```ts
export interface IUICtrlCreateContext {
    UIID: number;
    uiCtrlAssetName: string;
    bundleName: string;
    prefabPath: string;

    uiKind?: UIKind;
    layer?: UILayerName;
    maskPolicy?: UIMaskPolicy;
    modalPolicy?: UIModalPolicy;
    closePolicy?: UIClosePolicy;
    runtimeFeatures?: UIRuntimeFeatures;
}
```

用途：

- 让适配层和 controller 创建时能直接知道 UI 运行时语义
- 避免适配层反查 registry 时重复取配置

## 6. `IUIModule` 打开协议扩展

### 6.1 当前入口问题

当前入口：

```ts
openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUIForm?: boolean): number;
```

问题：

- `uiGroupName` 需要业务层手工传
- `pauseCoveredUIForm` 只覆盖“同组内被覆盖”的旧语义
- 无法表达 `maskPolicy` / `modalPolicy`

### 6.2 建议增加新入口

建议保留旧入口，并增加 options 入口：

```ts
export interface OpenUICtrlOptions {
    uiGroupName?: string;
    userData?: Object;

    pauseCoveredUIForm?: boolean;

    targetLayer?: UILayerName;
    maskPolicyOverride?: Partial<UIMaskPolicy>;
    modalPolicyOverride?: Partial<UIModalPolicy>;
    closePolicyOverride?: Partial<UIClosePolicy>;
}
```

```ts
openUICtrl(UIID: number, options?: OpenUICtrlOptions): number;
openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
```

### 6.3 兼容策略

第一轮兼容方式：

- 保留旧签名
- 内部统一转成 `OpenUICtrlOptions`
- 若 `options.uiGroupName` 缺失，则按 `UIShowConfig.layer` 推导默认 group
- 若 `pauseCoveredUIForm` 缺失，则按 `defaultPauseCoveredUIForm` 和 `modalPolicy` 推导

## 7. 跨组 Modal 调度方案

### 7.1 当前问题

当前 `UIGroup.refresh()` 只能处理同组内遮挡。  
如果 `PopupRoot` 盖住 `PageRoot`：

- 视觉成立
- 输入可能被拦截
- 但 `PageRoot` 不会自动收到框架级 `onCover/onPause`

### 7.2 建议新增调度器

建议在 `UIModule` 内部增加一层 `UIModalCoordinator`，职责：

- 观察当前所有 layer 顶层 UI
- 根据其 `modalPolicy` 计算受影响的下层 layer
- 分发跨组 `cover/pause/resume/uncover`

### 7.3 计算规则

示意规则：

1. 从高到低扫描当前激活 layer
2. 找出启用了 `modalPolicy.enabled` 的顶层 UI
3. 对其声明的 `affectLayers` 应用策略
4. 下层受影响 layer：
   - 进入 covered 状态
   - 根据 `pauseBelow` 决定是否 pause
   - 根据 `hideBelow` 决定是否隐藏
   - 根据 `suspendHeavyEffectsBelow` 决定是否通知重资源挂起

### 7.4 第一轮不做的内容

- 不做全局 screenshot freeze coordinator
- 不做多相机快照缓存

## 8. 生命周期升级方案

### 8.1 当前问题

当前 `IUICtrl` 生命周期命名不够清晰，尤其是：

- `onInit`
- `onShow`
- `onActive`

### 8.2 建议的兼容升级

不立即废弃旧接口，但建议补一个新的生命周期语义层：

```ts
export interface IUICtrlLifecycleV2 {
    onCreateOnce?(context: IUICtrlCreateContext): void;
    onOpen?(userData?: Object): void;
    onBeforeShow?(userData?: Object): void;
    onAfterShow?(userData?: Object): void;

    onCoveredByModal?(reason?: unknown): void;
    onUncoveredByModal?(reason?: unknown): void;
    onSuspendHeavyEffects?(): void;
    onResumeHeavyEffects?(): void;
}
```

### 8.3 兼容映射建议

- 首次实例创建时：
  - `onCreateOnce` -> `onInit`
- 每次打开时：
  - `onOpen` -> `onShow`
- 同组内覆盖：
  - 保持 `onCover/onPause/onResume/onUncover`
- 跨组 modal：
  - 推荐新增 `onCoveredByModal/onUncoveredByModal`

原因：

- 不应把“同组栈覆盖”和“跨组 modal 遮挡”混成同一个语义
- 这样业务层才可以针对 popup/overlay 覆盖做更细颗粒度优化

## 9. Cocos 第一轮试行协议落点

### 9.1 `UIShowConfigRegistry`

当前 [cocos-ui-ctrl-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/ui/cocos-ui-ctrl-helper.ts) 中 registry 已经具备扩展能力。  
第一轮建议直接把新增字段挂到 registry 项上。

### 9.2 Root / Layer 映射

建议 bootstrap 时显式支持：

- `pageRoot`
- `hudRoot`
- `popupRoot`
- `overlayRoot`
- `toastRoot`

同时保留兼容：

- `uiRoot` 仍可作为默认 `PageRoot`
- 未单独提供 `hudRoot/toastRoot` 时，可回退到 `uiRoot` 或 `overlayRoot`

### 9.3 遮罩实现边界

第一轮不强制框架生成统一 prefab 遮罩资源，但建议：

- 由 Cocos adapter 提供标准 mask node helper
- 业务弹框不再自己在 root 上任意绑点击关闭
- 点击背景关闭只绑定在 mask 节点

## 10. 迁移策略

### 10.1 对现有业务代码的影响

旧代码仍可继续使用：

```ts
uiModule.openUICtrl(UIID, "Popup", userData, true);
```

新代码推荐使用：

```ts
uiModule.openUICtrl(UIID, {
    userData,
    targetLayer: "Popup"
});
```

### 10.2 对 starter 示例的迁移

starter 第一轮迁移目标：

- 首页归类为 `page`
- 示例弹窗归类为 `popup`
- 状态面板归类为 `overlay` 或 `hud`
- 增加标准 mask + close policy 演示

## 11. 本轮协议草案的结论

Task 3 推荐先按下面的协议方向推进实现：

1. 扩展 `UIShowConfig`
2. 扩展 `IUICtrlCreateContext`
3. 为 `IUIModule` 增加 options 型打开入口
4. 在 `UIModule` 内增加跨组 `UIModalCoordinator`
5. 用“兼容旧生命周期 + 增量新增 V2 生命周期”的方式落地

这样能最大程度复用现有代码，又能把框架从“可运行”推进到“可商业治理”。

下一步的 Cocos 试行切片详见：

- [商业级 UI Cocos 第一轮试行实施方案](/E:/project/cocos/workspace/godmud/fl-framework/docs/design/commercial-ui-cocos-trial-plan.zh-CN.md)
