# 运行时诊断与排障闭环

> 更新时间：2026-04-01
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目标任务：`TODO-S2`

## 1. 文档目的

这份文档用于把当前框架已经具备的诊断入口整理成固定排障顺序，避免项目接入时出现以下问题：
- 明明已有调试接口，但不知道先看哪个
- 资源、UI、Entity、网络问题混在一起排查
- 问题最后只停留在“感觉像框架问题”而没有闭环结论

## 2. 排障总原则

### 2.0 优先抓取统一运行时快照

项目已经接入 `RuntimeDiagnosticsModule` 时，优先用统一快照作为排障入口：

```ts
import { FLFrameworkLaunch, RuntimeDiagnosticsModule } from "fl-framework";

const diagnostics = FLFrameworkLaunch.getModule(RuntimeDiagnosticsModule);
const snapshot = diagnostics.captureSnapshot({
  activeAssetsOnly: true,
  includeAssetHistory: false
});
```

这份快照会聚合框架模块链、内存、资源、UI、Entity、Network 和 ObjectPool 状态。后续再根据 section 进入具体模块排查。

如果问题同时涉及 FPS 抖动、慢帧或真机日志，优先打开 `RuntimeProfilerModule` 快照：

```ts
import { FLFrameworkLaunch, RuntimeProfilerModule } from "fl-framework";

const profiler = FLFrameworkLaunch.getModule(RuntimeProfilerModule);
const snapshot = profiler.captureSnapshot({
  includeDiagnostics: true,
  diagnosticsOptions: {
    activeAssetsOnly: true,
    includeAssetHistory: false
  },
  logOptions: {
    limit: 40,
    reverse: true
  }
});
```

Profiler 快照会同时给出帧采样、慢帧统计、内存摘要、最近日志和可选诊断快照，更适合移动端现场排障。

### 2.1 先判断问题类型，再进入对应链路
推荐先把问题分成以下四类：
- 资源生命周期问题
- UI / Entity 生命周期问题
- 网络状态机或协议问题
- 启动 / 导出 / 接入问题

### 2.2 先看框架公开诊断面，不直接追内部实现
排查时优先使用：
- 公开模块接口
- 适配器 helper 公开接口
- 统一日志与错误模型

不建议一开始就直接跳到内部字段或深路径源码判断问题。

### 2.3 每次排障都要形成结论归类
结论至少进入以下之一：
- 框架缺陷
- 项目接入问题
- 文档缺失
- 增强项

## 3. 资源问题排障顺序

### 3.0 先理解三种诊断状态
当前资源诊断需要先区分三类状态：
- 当前态：`Loaded / Retained / Idle`
- 历史态：`Released`，但记录仍保留在诊断历史中
- 裁剪态：超过历史保留窗口或历史数量上限后，记录已从诊断图中移除

默认兼容行为：
- `dumpDiagnosticsSnapshot()` 默认仍包含 released history
- 如果只想看当前未收口的问题，优先使用：

```ts
dumpDiagnosticsSnapshot({ activeOnly: true });
```

如果项目希望默认快照不显示 released history，可配置：

```ts
assetModule.setDiagnosticsDefaultIncludeReleasedHistory(false);
```

### 3.1 第一步：确认资产是否仍被逻辑持有
优先调用：
- `getAssetRecordInfo(assetKey)`

重点看：
- `refCount`
- `ownerScopeIds`
- `parentAssetKeys`
- `state`
- `isBackendRetained`
- `isHistoryRecord`
- `releasedAt`

判断方式：
- `refCount > 0`：说明还有逻辑 owner，没有资格谈“为什么没释放”
- `refCount == 0` 且 `isBackendRetained == true`：通常表示进入 idle window，等待 sweep
- `parentAssetKeys` 不为空：说明可能是派生资源链路未完全释放
- `state == Released && isHistoryRecord == true`：说明资源已经释放，但当前仍保留在诊断历史窗口里
- `releasedAt` 存在：可结合历史保留窗口判断“为什么现在还能看到这条记录”

### 3.2 第二步：确认是哪一个 scope 没释放
优先调用：
- `getScopeInfo(scopeId)`

使用时机：
- `ownerScopeIds` 不为空
- 已知问题和某个 UI / Entity / 节点实例相关

判断方式：
- 如果 scope 仍存在且资产列表未清空，优先检查业务侧是否真的调用了关闭 / 隐藏 / dispose 路径
- 如果 scope 不该存在却仍存在，才继续怀疑框架生命周期缺陷

### 3.3 第三步：确认 bundle 是否被正确阻塞
优先调用：
- `dumpBundleGraph()`
- `dumpDiagnosticsSnapshot()`

重点看：
- `policy`
- `isUnloadable`
- `activeAssetKeys`
- `retainedAssetKeys`

判断方式：
- `retainedAssetKeys` 不为空：仍有逻辑持有关系
- `activeAssetKeys` 仍有非 bundle 资源：说明 bundle 被正确阻塞，不属于误卸载失败
- 聚合快照中的 `backendRetainedAssetCount / idleAssetCount / unloadableBundleCount` 可用于快速判断当前是局部问题还是系统性问题

补充建议：
- 只想看当前问题：

```ts
dumpDiagnosticsSnapshot({ activeOnly: true });
```

- 想隐藏 released history，但仍保留历史摘要：

```ts
dumpDiagnosticsSnapshot({ includeReleasedHistory: false });
```

- 连历史摘要也不想看：

```ts
dumpDiagnosticsSnapshot({
  includeReleasedHistory: false,
  includeHistorySummary: false
});
```

此时建议重点关注：
- `summary.currentRecordCount`
- `summary.historyRecordCount`
- `historySummary`

## 4. UI / Entity 问题排障顺序

### 4.1 第一步：先确认 registry 与配置是否正确
重点确认：
- `UIShowConfigRegistry`
- `EntityPrefabRegistry`
- `bundleName / assetName / prefabPath`
- 默认分组与挂载根节点

### 4.2 第二步：确认是否走了框架公开入口
UI 应优先确认：
- open / close / closeAll
- 对象池回收是否仍走框架模块

Entity 应优先确认：
- show / hide / hideAll
- 是否绕过框架直接操作宿主对象

### 4.3 第三步：再回到资源 scope 排查
如果 UI / Entity 表现异常，最后统一回到：
- `getAssetRecordInfo()`
- `getScopeInfo()`
- `dumpAssetGraph()`

这样可以区分：
- 是业务没走正确入口
- 还是框架 scope 生命周期确实有漏洞

## 5. 网络问题排障顺序

### 5.1 第一步：先看通道状态机
优先关注：
- 当前 channel state
- close source
- reconnect policy 是否生效

已知可依赖语义：
- manual close 不触发自动重连
- close 会释放 pending RPC
- timeout / remote close / heartbeat timeout 都有明确收口路径

### 5.2 第二步：确认消息语义与 codec
重点确认：
- `Notify / Request / Response / Push` 是否使用正确
- `seq / rpcCallId` 是否符合当前协议兼容策略
- codec 是否把消息正确编码、解码和分发

### 5.3 第三步：再判断是不是宿主桥接问题
如果框架状态机与消息语义都正常，再看：
- socket 生命周期桥接
- 引擎宿主回调时序
- 项目自定义 codec / bridge

## 6. 启动与导出问题排障顺序

### 6.1 第一步：先确认是否通过单入口导入
推荐方式：
```ts
import { xxx } from "fl-framework";
```

不推荐：
```ts
import { xxx } from "fl-framework/src/**";
```

### 6.2 第二步：确认入口 profile 是否与项目目标一致
当前入口语义：
- 默认 `src/fl-framework.ts`：Cocos profile
- `src/entries/fl-framework.core.ts`：核心层
- `src/entries/fl-framework.cocos.ts`：核心层 + Cocos
- `src/entries/fl-framework.unity.ts`：核心层 + Unity
- `src/entries/fl-framework.godot.ts`：核心层 + Godot
- `src/entries/fl-framework.all.ts`：核心层 + 全部适配器

### 6.3 第三步：确认 bootstrap 入口是否用对
- Cocos：`bootstrapCocosFramework`
- Unity：`bindUnityFrameworkAdapters`
- Godot：`bindGodotFrameworkAdapters`

## 7. 最小排障闭环输出

每次排障至少输出：
- 问题分类
- 复现步骤
- 使用了哪些诊断入口
- 结论归类
- 是否需要补文档 / 回归 / 实现任务

推荐和以下文档配套使用：
- [runtime-diagnostics-debug-module.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-diagnostics-debug-module.zh-CN.md)
- [cocos-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-baseline.zh-CN.md)
- [cocos-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-report-template.zh-CN.md)
- [adapter-capability-matrix.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-capability-matrix.zh-CN.md)

## 8. 诊断保留策略建议

### 8.1 日常开发
建议保持默认配置：
- 保留 released history
- 不设置历史时间窗口
- 不设置历史数量上限

适用场景：
- 刚接入项目
- 正在排查“为什么刚刚释放了”
- 优先追求可追溯性

### 8.2 长时运行或压测
建议显式配置：

```ts
assetModule.setDiagnosticsReleasedHistoryRetentionSeconds(30);
assetModule.setDiagnosticsMaxReleasedHistoryCount(200);
```

适用场景：
- 长会话压测
- soak test
- 诊断图会持续膨胀的场景

### 8.3 面板只关心当前阻塞
建议显式配置或显式传参：

```ts
assetModule.setDiagnosticsDefaultIncludeReleasedHistory(false);
```

或：

```ts
dumpDiagnosticsSnapshot({ activeOnly: true });
```

适用场景：
- 调试面板首页
- 当前阻塞问题清单
- 非追溯型运营诊断视图

## 9. 结论

当前框架已经具备足够做第一轮工程化排障的诊断面。下一步重点不是继续分散加零碎日志，而是要求项目验证和问题分析统一走这套闭环。
