# FL-Framework 项目接入与使用指南
> 更新时间：2026-04-09
> 适用对象：项目组、业务开发、接入同学

## 1. 框架定位
`fl-framework` 是一个与具体引擎解耦的 TypeScript 游戏框架。

目标只有三件事：
- 业务逻辑尽量不直接耦合 Cocos / Unity / Godot
- 通过适配器桥接不同引擎能力
- 对项目侧始终提供统一导入方式

```ts
import { xxx } from "fl-framework";
```

项目侧不应该依赖 `src/**` 这样的内部源码路径。
最终给项目组的是构建产物：`.js/.min.js + .d.ts + docs/api`，不是源码目录。

## 2. 推荐导入方式
推荐：

```ts
import { FLFrameworkLaunch, asset, ui, Entity, net, procedure, task, taskInfra } from "fl-framework";
```

如果要使用基础任务设施，推荐优先从 `taskInfra` 获取，而不是继续把所有异步设施都放在 `task` 语义下：

```ts
import { task, taskInfra } from "fl-framework";

const queue = taskInfra.FLAsyncTaskQueue.create("loading");
const pool = new taskInfra.TaskPool();
```

如果需要引擎适配能力，也仍然从单入口导入：

```ts
import {
  bootstrapCocosFramework,
  CocosFrameworkDriver,
  CocosAssetHelper,
  ensureMaskNode,
  applyMaskVisual,
  bindMaskClose
} from "fl-framework";
```

不要这样导入：

```ts
import { UIModule } from "fl-framework/src/ui/ui-module";
```

适配器公开导出面约束可参考：
- [adapter-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-public-export-surface.zh-CN.md)

## 3. 项目侧常用模块
项目组通常会直接使用这些模块：
- `FLFrameworkLaunch`：模块获取、统一更新、统一关闭
- `asset`：资源加载
- `ui`：UI 打开、关闭、分组、回收
- `Entity`：实体显示、隐藏、分组、回收
- `net`：网络通道、连接、RPC、消息分发
- `http`：HTTP 请求
- `fsm`：有限状态机
- `procedure`：全局流程
- `task`：业务任务模块
- `taskInfra`：异步任务队列、任务池、代理任务等基础设施
- `localization`：本地化
- `objectPool`：对象池
- `mvvm`：数据绑定

补充建议：
- 新项目如果是在写任务模块逻辑，优先使用 `task`
- 新项目如果是在写 `FLAsyncTaskQueue`、`TaskPool`、`ITaskAgent` 这类基础设施，优先使用 `taskInfra`

## 4. 接入原则
无论接哪个引擎，都建议只在启动层做这几件事：
1. 创建并 bootstrap 框架上下文
2. 绑定引擎适配器 helper，或直接使用适配器 bootstrap 入口
3. 注册 UI / Entity / Asset 配置
4. 在引擎生命周期里驱动适配器 driver 的 `update()` 与 `shutdown()`

推荐优先使用各引擎的 driver，而不是在项目入口层反复手写：

```ts
driver.bootstrap(options);
driver.update(deltaTime, realDeltaTime);
driver.shutdown();
```

只有在宿主工程确实需要自定义生命周期封装时，才直接调用 `FLFrameworkLaunch.update()` / `shutdown()`。

## 5. Cocos 接入建议
当前仓库主线是 Cocos，优先建议使用：
- `bootstrapCocosFramework`
- `CocosFrameworkDriver`

核心参考：
- [cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

最小接入示意：

```ts
import {
  bootstrapCocosFramework,
  CocosFrameworkDriver
} from "fl-framework";
```

通常需要准备的输入：
- `uiRoot`
- 可选 `pageRoot / hudRoot / popupRoot / overlayRoot / toastRoot`
- `entityRoot`
- `uiConfigs`
- `entityPrefabs`
- 可选 `networkCodec`
- 可选 `bundleResolver`
- 可选 `assetAddressResolver`

### 5.1 推荐的五层 UI Root
商业项目接入 Cocos 时，建议一开始就把 Canvas 下的 UI 根节点固定成五层：

- `PageRoot`
- `HUDRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`

推荐理解为：
- `PageRoot`：全屏页面，如首页、背包、主城
- `HUDRoot`：常驻叠加层，如货币栏、血条、快捷入口
- `PopupRoot`：强交互弹窗，如确认框、奖励弹窗、活动弹窗
- `OverlayRoot`：覆盖型层，如引导遮罩、全局状态面板、阻断层
- `ToastRoot`：弱交互提示层，如飘字、短提示

框架侧现在已经支持把这五层 root 直接接入 `bootstrapCocosFramework()`：

```ts
bootstrapCocosFramework({
  uiRoot: pageRoot,
  hudRoot,
  popupRoot,
  overlayRoot,
  toastRoot,
  entityRoot,
  uiConfigs,
  entityPrefabs
});
```

如果项目还处在旧结构，也可以只传 `uiRoot + popupRoot`，但这只是兼容模式，不是推荐终态。

### 5.2 FreezeRoot 与 Screenshot-Freeze 接入建议
如果项目准备启用 `freezeBelow`，推荐额外准备一个运行时技术层：

- `FreezeRoot`

它不是新的业务 UI Group，而是专门给 screenshot-freeze 替身节点使用的挂载层。

推荐摆放位置：
- `PageRoot`
- `HUDRoot`
- `FreezeRoot`
- `PopupRoot`
- `OverlayRoot`
- `ToastRoot`

关键点：
- `FreezeRoot` 应放在 `HUDRoot` 和 `PopupRoot` 之间，避免 freeze 替身压住真实弹窗
- `freezeBelow` 只表示“允许进入 freeze 候选流程”，不等于一定会生成截图
- backend 不可用或创建 session 失败时，框架会自动回退到 `pauseBelow + suspendHeavyEffectsBelow`

推荐接法：

```ts
bootstrapCocosFramework({
  uiRoot: pageRoot,
  hudRoot,
  popupRoot,
  overlayRoot,
  toastRoot,
  uiFreezeRoot: freezeRoot,
  uiFreezeBackendOptions: {
    displayFactory: createProjectUIFreezeDisplay
  },
  entityRoot,
  uiConfigs,
  entityPrefabs
});
```

第一轮项目接入建议先验证这四件事：
1. Page 被 Popup / Overlay 覆盖时是否进入 freeze 会话
2. Freeze 替身是否落在正确层级
3. 上层关闭后真实 Page 是否恢复
4. 临时替身节点是否跟随 session 一起清理

### 5.2.1 `uiCamera` 与 3D 场景补充说明
如果项目主场景是 3D，建议直接参考专门文档：

- [cocos-ui-bootstrap-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-ui-bootstrap-guide.zh-CN.md)
- [cocos-ui-prefab-structure-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-ui-prefab-structure-guide.zh-CN.md)

该文档单独说明了：

- `uiCamera` 为什么应该放在框架适配层
- 框架当前如何自动创建并绑定 `UICamera`
- 业务层如何通过公开接口获取 `uiCamera`
- 示例工程当前的标准接法
- Page / Popup / Overlay / Toast 的预制体结构推荐

### 5.3 示例工程维护注意事项
如果你在维护仓库内的 Cocos 示例工程，先记住一个边界：

- `assets/scripts/**` 属于源码，出现乱码要修
- `library/**` 属于 Cocos 编辑器缓存，不当作源码修

这意味着：

- 示例工程里的流程脚本、服务脚本、UI 控制器、状态面板文案都应该保持 UTF-8 正常可读
- `library` 里的字符串如果是编辑器导入缓存，不应直接当作源码问题处理

当前仓库已经把 `examples` 纳入乱码检查，但排除了以下目录：

- `examples/**/library`
- `examples/**/Library`

这样做的目的，是避免把 Cocos / Unity 的缓存目录误判成源码问题。

示例工程维护时推荐顺序：
1. 先改 `assets/scripts/**` 等源码目录
2. 运行 `node scripts/check-mojibake.js`
3. 如果还报错，再判断是不是命中了引擎缓存或第三方包目录

如果要看完整维护边界和排查规则，可直接参考：
- [source-encoding-maintenance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/source-encoding-maintenance.zh-CN.md)

## 6. 统一资源语义
项目层建议统一只传：
- `bundleName`
- `assetName`

不要在业务层硬编码某个引擎特有的资源模型。

原因：
- Cocos 常见是 `bundle + prefabPath`
- Unity 可能映射到 Addressables key
- Godot 可能映射到 `res://` 或自定义资源 key

这些差异应该由适配层处理，而不是业务层处理。

### 6.1 加载、持有、释放是三件事
当前资源层已经明确区分：
- `load*`：只是把资源加载进框架缓存
- `retain/bind`：声明“这份资源现在被谁持有”
- `release/disposeScope`：释放 owner，允许资源进入 idle 或真正回收

项目侧需要重点记住：
- `getAsset()` 只是查缓存，不会增加引用
- `assignAssetToNode()` / `assignRenderAsset()` 会建立 owner 关系
- `scope.dispose()` 会批量释放这个 scope 下持有的资源
- UI / Entity / 节点动态资源建议统一走 scope 体系，不要再手写零散 `addRef/decRef`

如果要理解当前 Cocos 主链路里“界面动态资源是怎么自动跟随生命周期释放”的完整流程，可直接看：
- [cocos-asset-release-flow.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-asset-release-flow.zh-CN.md)

### 6.2 项目侧如何调试资源未释放
现在可以直接通过 `assetModule` 或 `CocosAssetHelper` 查询调试信息：

```ts
import { CocosAssetHelper } from "fl-framework";

const helper = new CocosAssetHelper({ assetModule });

const assetInfo = helper.getAssetRecordInfo("asset:ui:main-panel:Prefab");
const scopeInfo = helper.getScopeInfo("asset-scope-12");
const assetGraph = helper.dumpAssetGraph();
const bundleGraph = helper.dumpBundleGraph();
const diagnostics = helper.dumpDiagnosticsSnapshot();
const activeOnlyDiagnostics = helper.dumpDiagnosticsSnapshot({
  activeOnly: true
});
```

排查顺序建议固定为：
1. 先看 `getAssetRecordInfo(assetKey)`，确认 `refCount / ownerScopeIds / parentAssetKeys`
2. 如果还有 owner，再看 `getScopeInfo(scopeId)`，确认是哪一个 UI / Entity / 节点 scope 没释放
3. 如果怀疑 bundle 常驻，再看 `dumpBundleGraph()`
4. 如果要看整体分布，再看 `dumpDiagnosticsSnapshot()`

重点字段解释：
- `refCount`：当前逻辑持有计数
- `ownerScopeIds`：当前是谁在持有
- `parentAssetKeys`：派生资源依赖了哪条父资源，比如 remote `ImageAsset -> SpriteFrame`
- `state`：当前资源处于 `Loaded / Retained / Idle / Released` 哪个阶段
- `isBackendRetained`：当前是否还持有宿主侧 retain / 引用计数
- `isHistoryRecord`：当前是否只是保留在诊断历史中的已释放记录
- `releasedAt`：当前记录进入历史态的时间戳

### 6.3 如何控制诊断历史保留策略
如果项目需要控制长会话下的诊断历史规模，现在可以直接通过公开 API 配置：

```ts
assetModule.setDiagnosticsReleasedHistoryRetentionSeconds(30);
assetModule.setDiagnosticsMaxReleasedHistoryCount(200);
assetModule.setDiagnosticsDefaultIncludeReleasedHistory(false);

const retentionConfig = assetModule.getDiagnosticsRetentionConfig();
```

如果项目主要通过 `CocosAssetHelper` 排障，也可以直接走 helper：

```ts
helper.setDiagnosticsReleasedHistoryRetentionSeconds(30);
helper.setDiagnosticsMaxReleasedHistoryCount(200);
helper.setDiagnosticsDefaultIncludeReleasedHistory(false);
```

推荐理解为三层能力：
- `setDiagnosticsReleasedHistoryRetentionSeconds()`：控制 released history 最长保留多久
- `setDiagnosticsMaxReleasedHistoryCount()`：控制最多保留多少条历史记录
- `setDiagnosticsDefaultIncludeReleasedHistory()`：控制默认快照是否显示 released history

推荐策略：
- 日常排障：保留默认配置，优先保证可追溯
- 长时压测：设置时间窗口和数量上限，避免历史记录无限增长
- 面板只关心当前阻塞：把默认 `includeReleasedHistory` 设为 `false`，或调用 `dumpDiagnosticsSnapshot({ activeOnly: true })`

### 6.4 如何理解默认快照
默认 `dumpDiagnosticsSnapshot()` 不是“只看当前活跃对象”，而是“当前记录 + released history”。

因此常见现象有两类：
- 资源明明已经释放了，但默认快照里还能看到
  - 这通常是正常现象，表示它仍处于历史保留窗口中
- `getAssetRecordInfo(assetKey)` 查不到
  - 不一定代表资源没加载过，也可能代表这条历史记录已经被裁剪

如果你只想看当前还没收口的问题，建议直接用：

```ts
helper.dumpDiagnosticsSnapshot({ activeOnly: true });
```

完整排障闭环参考：
- [runtime-diagnostics-playbook.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-diagnostics-playbook.zh-CN.md)
- [cocos-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-baseline.zh-CN.md)

## 7. UI / Entity 接入建议
### 7.1 UI
项目侧建议维护稳定配置表：
- `UIID -> UIShowConfigRegistry`

至少约定：
- UI 资源名
- bundle 名
- 语义层级
- 控制器类型

当前推荐把 UI 配置从“业务手填 groupName”切到“语义 layer 驱动”：

```ts
export const UI_CONFIGS: UIShowConfigRegistry = {
  10001: {
    bundleName: "resources",
    prefabPath: "ui/home",
    uiKind: "page",
    layer: "Page",
    component: "HomeUICtrl"
  },
  20001: {
    bundleName: "resources",
    prefabPath: "ui/popup-confirm",
    uiKind: "popup",
    layer: "Popup",
    defaultPauseCoveredUIForm: true,
    maskPolicy: {
      enabled: true,
      color: "#08111D",
      opacity: 196,
      blockInput: true
    },
    modalPolicy: {
      enabled: true,
      affectLayers: ["Page", "HUD"],
      pauseBelow: true,
      suspendHeavyEffectsBelow: true
    },
    closePolicy: {
      allowManualClose: true,
      closeOnMaskTap: true,
      closeOnBackKey: true,
      closeOnEscapeKey: true
    },
    component: "ConfirmPopupUICtrl"
  }
};
```

推荐打开方式：

```ts
uiModule.openUICtrl(10001);
uiModule.openUICtrl(20001, {
  userData: { source: "inventory" }
});
```

这条链路会按 `UIShowConfig.layer` 自动推导到对应 UI 组。
只有在项目需要显式覆盖时，再传 `uiGroupName` 或 `targetLayer`。

如果项目需要按单次打开行为覆盖策略，现在可以直接传：

```ts
uiModule.openUICtrl(20001, {
  targetLayer: "Popup",
  userData: { source: "inventory" },
  maskPolicyOverride: {
    opacity: 220
  },
  modalPolicyOverride: {
    pauseBelow: true
  },
  closePolicyOverride: {
    closeOnMaskTap: false
  }
});
```

推荐理解为三层合并顺序：
- `UIShowConfig` 默认策略
- 注册表显式配置
- 本次 `openUICtrl()` 的 override

推荐顺序：
- 第一优先：让 prefab 根节点自带控制器组件，配置表只保留 `bundleName + prefabPath`
- 第二优先：在 Cocos 项目里使用 `component: "YourUICtrl"`，直接填写 `@ccclass` 名称，减少配置文件中的脚本导入
- 第三优先：继续使用 `component: YourUICtrlClass` 构造器模式

如果使用 Cocos 字符串组件模式：
- 组件类必须带 `@ccclass("YourUICtrl")`
- 组件脚本必须已被宿主工程加载
- UI 控制器必须继承 `CocosUICtrl`

### 7.1.1 Popup 推荐结构
推荐把弹窗 prefab 固定成：

- `PopupRoot`
- `Mask`
- `Panel`
- `Content`

推荐约束：
- `Mask` 只负责遮罩显示、输入阻断和点击关闭
- `Panel` 只负责视觉承载，不直接绑定关闭逻辑
- `Content` 放业务文案、按钮和动画节点

在 Cocos 项目里，可以直接复用根入口导出的适配器辅助函数：

```ts
import { applyMaskVisual, bindMaskClose, ensureMaskNode } from "fl-framework";

const maskNode = ensureMaskNode(this.node, "Mask");
applyMaskVisual(maskNode, this.createContext?.maskPolicy, this.node);
bindMaskClose(maskNode, () => {
  this.closeSelf();
}, this.createContext?.closePolicy, this.createContext?.maskPolicy);
```

### 7.1.2 Page / HUD 被 Popup 覆盖时的生命周期
当前运行时已经支持两类回调同时工作：

- 旧生命周期
  - `onPause / onResume`
  - `onCover / onUncover`
- 新的跨组 modal 生命周期
  - `onCoveredByModal / onUncoveredByModal`
  - `onSuspendHeavyEffects / onResumeHeavyEffects`

建议用法：
- `onPause / onResume` 处理逻辑暂停与恢复
- `onCoveredByModal / onUncoveredByModal` 处理“被 popup/overlay 覆盖”的业务状态
- `onSuspendHeavyEffects / onResumeHeavyEffects` 处理粒子、后处理、重动画等降载

如果业务控制器继承 `CocosUICtrl`，现在可以直接通过基类的 `createContext` 读取本次打开的运行时配置：

```ts
const layer = this.createContext?.layer;
const modalPolicy = this.createContext?.modalPolicy;
const closePolicy = this.createContext?.closePolicy;
```

### 7.2 Entity
项目侧建议维护稳定配置表：
- `entityAssetName -> EntityPrefabRegistry`

至少约定：
- 资源名
- bundle 名
- prefab 路径
- 默认实体组

在 Cocos 项目中，`EntityPrefabRegistry.component` 也支持直接填写 `@ccclass` 名称字符串。

如果使用字符串组件模式：
- 实体组件必须带 `@ccclass("YourEntity")`
- 实体组件必须继承 `CocosEntity`
- 配置名必须和 `ccclass` 注册名一致

## 8. 网络层使用建议
项目层建议把网络拆成三层：
1. 框架通道层
2. 协议编解码层
3. 业务消息分发层

当前框架已经提供：
- 通道生命周期管理
- 连接状态管理
- RPC 超时
- 心跳超时
- 通道关闭时释放 pending RPC
- 可选的模块层自动重连调度接口
- `Notify / Request / Response / Push` 四类消息语义

项目层主要补：
- 协议定义
- 编解码器
- 消息注册
- 业务错误处理

### 8.1 网络排障建议
网络问题建议按这个顺序查：
1. 先看 channel state 与 close source
2. 再看消息语义是否正确使用了 `Notify / Request / Response / Push`
3. 最后再排查宿主 socket 生命周期与项目 codec

详细说明参考：
- [runtime-diagnostics-playbook.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-diagnostics-playbook.zh-CN.md)
- [network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
- [network-rpc-sequence-and-proto-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-plan.zh-CN.md)
- [project-proto-bridge-minimum-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-proto-bridge-minimum-checklist.zh-CN.md)
- [network-rpc-regression-matrix-and-test-report.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-regression-matrix-and-test-report.zh-CN.md)
- [network-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-public-export-surface.zh-CN.md)
- [network-project-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-project-validation-baseline.zh-CN.md)

## 9. RPC 语义说明
当前框架内部已经统一为：
- `Notify`：单向通知，不等回包，`seq = 0`
- `Request`：请求消息，需要回包，`seq > 0`
- `Response`：响应消息，命中等待中的 RPC
- `Push`：服务器主动推送，不属于某个等待中的 RPC

对外 API 不变：

```ts
channel.send(message);
const rsp = await channel.sendAsync<TResult>(message);
```

如果业务层需要“主动取消等待中的 RPC”，现在可以使用：

```ts
const request = channel.sendCancelableAsync<LoginRq, LoginRs>(message, 5000);

// 需要时主动取消
request.cancel();

// 或继续 await 它的 Promise
const result = await request.task;
```

句柄提供：
- `sequence`：当前 RPC 序号
- `task`：响应 Promise
- `isCompleted`：是否已经结束
- `isCancelled`：是否由业务主动取消

### 9.1 JSON 协议
JSON 适配器现在显式支持：
- `cmd`
- `type`
- `seq`
- `rpcCallId`（兼容旧协议）

新项目建议按 `type + seq` 组织协议；旧项目仍可继续只用 `rpcCallId`。

### 9.2 Protobuf 协议
protobuf 适配器当前走的是“兼容你现有 Cocos 项目生成物”的方案：
- 不要求消息体里带 `type`
- 不要求改 `GamePb/FLGamePB` 生成结构
- 继续沿用旧包头里的 `rpcCallId`
- 框架内部把 `rpcCallId` 视为 `sequence` 的兼容别名

也就是说，protobuf 和 JSON 在框架内部都会收敛到同一套 RPC 流程，但对项目现有协议尽量无侵入。

如果要继续推进项目级接入规范，优先参考：
- [network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
- [network-rpc-sequence-and-proto-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-plan.zh-CN.md)
- [project-proto-bridge-minimum-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-proto-bridge-minimum-checklist.zh-CN.md)
- [network-rpc-regression-matrix-and-test-report.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-regression-matrix-and-test-report.zh-CN.md)
- [network-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-public-export-surface.zh-CN.md)
- [network-project-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-project-validation-baseline.zh-CN.md)

## 10. 自动重连策略接口
当前框架已经补上“模块层可选自动重连调度”，位置在 `net.NetworkModule`。

设计边界：
- 默认不启用自动重连
- `manual close` 不会触发自动重连
- 只负责“何时再次 connect”
- 不负责自动重放待发送消息或未完成 RPC

业务层可以通过 `reconnectPolicy` 注入自己的策略：

```ts
networkModule.reconnectPolicy = {
    shouldReconnect(context) {
        return context.closeSource === net.NetChannelCloseSource.Remote && context.attempt <= 3;
    },
    getReconnectDelaySeconds(context) {
        return context.attempt;
    }
};
```

策略上下文会提供：
- `channel`
- `channelId`
- `attempt`
- `closeSource`
- `errorCode`

## 11. 适配器接入建议
### 11.1 Cocos
当前是主验证链路，优先推荐用于真实项目落地。

### 11.2 Unity / Godot
当前已经具备：
- `bootstrapUnityFramework / bootstrapGodotFramework`
- `UnityFrameworkDriver / GodotFrameworkDriver`
- 兼容旧接入方式的 `bindUnityFrameworkAdapters / bindGodotFrameworkAdapters`
- asset helper
- release backend 注入点
- UI / Entity / network helper

但仍需项目侧补：
- bridge
- resolver
- socket 生命周期
- 宿主对象挂载细节

推荐接入姿势已经从“手动 bind + 手动建组 + 手动 update”收敛为“bootstrap + driver”。

适配器当前能力对照可参考：
- [adapter-capability-matrix.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-capability-matrix.zh-CN.md)
- [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)

## 12. 总结
项目侧最重要的三条约束不变：
1. 只从 `fl-framework` 单入口导入
2. 业务层只传统一语义，不直接处理引擎差异
3. 资源、UI、Entity、网络问题优先走框架公开诊断面排查
