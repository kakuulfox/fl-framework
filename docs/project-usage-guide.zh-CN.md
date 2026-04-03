# FL-Framework 项目接入与使用指南
> 更新时间：2026-04-01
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
import { FLFrameworkLaunch, asset, ui, Entity, net, procedure, task } from "fl-framework";
```

如果需要引擎适配能力，也仍然从单入口导入：

```ts
import {
  bootstrapCocosFramework,
  CocosFrameworkDriver,
  CocosAssetHelper,
  cocosAdapter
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
- `task`：任务与异步任务链
- `localization`：本地化
- `objectPool`：对象池
- `mvvm`：数据绑定

## 4. 接入原则
无论接哪个引擎，都建议只在启动层做这几件事：
1. 创建框架模块
2. 绑定引擎适配器 helper
3. 注册 UI / Entity / Asset 配置
4. 在引擎生命周期里驱动 `FLFrameworkLaunch.update()` 和 `shutdown()`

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
- `entityRoot`
- `uiConfigs`
- `entityPrefabs`
- 可选 `networkCodec`
- 可选 `bundleResolver`
- 可选 `assetAddressResolver`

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
- 所属 UI 组
- 控制器类型

### 7.2 Entity
项目侧建议维护稳定配置表：
- `entityAssetName -> EntityPrefabRegistry`

至少约定：
- 资源名
- bundle 名
- prefab 路径
- 默认实体组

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
- bootstrap / bind 入口
- asset helper
- release backend 注入点
- UI / Entity / network helper

但仍需项目侧补：
- bridge
- resolver
- socket 生命周期
- 宿主对象挂载细节

适配器当前能力对照可参考：
- [adapter-capability-matrix.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-capability-matrix.zh-CN.md)
- [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)

## 12. 总结
项目侧最重要的三条约束不变：
1. 只从 `fl-framework` 单入口导入
2. 业务层只传统一语义，不直接处理引擎差异
3. 资源、UI、Entity、网络问题优先走框架公开诊断面排查
