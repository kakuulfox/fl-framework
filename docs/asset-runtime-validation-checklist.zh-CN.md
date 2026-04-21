# 资源运行时压测清单

> 更新时间：2026-03-31
> 适用范围：Cocos 项目接入 `fl-framework` 资源 ownership / bundle policy / idle release 机制后的业务项目级验证

## 目标

这份清单用于验证以下问题：

- UI / Entity 高频开关后是否存在资源泄漏
- `assetIdleReleaseSeconds / bundleIdleReleaseSeconds` 是否符合预期
- `dumpAssetGraph / dumpBundleGraph` 输出是否能解释“为什么还没释放”
- `isBackendRetained` 与真实资源释放时机是否一致

## 压测前准备

1. 启用资源调试入口
- 确保项目能调用：
  - `getAssetRecordInfo(assetKey)`
  - `getScopeInfo(scopeId)`
  - `dumpAssetGraph()`
  - `dumpBundleGraph()`

2. 建议记录参数
- `assetIdleReleaseSeconds`
- `bundleIdleReleaseSeconds`
- 参与压测的 bundle 名
- 参与压测的关键 prefab / 图集 / remote 资源名

3. 建议观察项
- 内存曲线
- bundle 是否按预期卸载
- `activeAssetKeys / retainedAssetKeys`
- `IAssetRecordInfo.isBackendRetained`

## 场景 1：UI 高频打开关闭

操作：
- 连续打开/关闭同一个 UI 100~300 次
- 同时覆盖：普通打开、关闭、快速连点打开、关闭中再次打开

期望：
- `dumpAssetGraph()` 中该 UI prefab 对应记录最终进入 `Idle` 或 `Released`
- 如果对象池保留实例：`refCount == 0` 但可能仍在 cache 中
- 若配置了 `assetIdleReleaseSeconds > 0`：
  - 关闭后短时间内 `isBackendRetained == true`
  - 进入 idle sweep 后变为 `false`
- `dumpBundleGraph()` 中对应 bundle 最终能进入可卸载态

## 场景 2：Entity 高频创建隐藏回收

操作：
- 同一实体反复 `show/hide`
- 混合对象池复用与真正淘汰

期望：
- `instance scope / session scope` 能正确分离
- hide 后 session asset 不再 retained
- 真正淘汰实例后 prefab 对应 instance scope 消失

## 场景 3：节点换图 / SpriteFrame 替换

操作：
- 对同一节点连续替换图片 50~100 次
- 包含：本地资源、remote 派生 `SpriteFrame`

期望：
- `assignRenderAsset()` 会释放旧 lease
- 旧图对应 asset record 的 `refCount` 不会持续累积
- remote 派生资源释放后，父 `ImageAsset` 最终也能跟着释放

## 场景 4：Bundle 反复进出场景

操作：
- 循环进入/退出依赖临时 bundle 的场景 20~50 次
- 每轮退出后等待超过 `assetIdleReleaseSeconds + bundleIdleReleaseSeconds`

期望：
- bundle 不会在仍有活跃 cache asset 时提前卸载
- 资产清理完成后，`dumpBundleGraph()` 中：
  - `activeAssetKeys` 为空或只剩 bundle 自身
  - `retainedAssetKeys` 为空
  - `isUnloadable == true`
- 最终 bundle 被正常卸载

## 场景 5：Remote 资源长时间运行

操作：
- 连续加载同一 remote 图片
- 加载后赋值到节点，再销毁节点
- 重复 20~50 轮

期望：
- 同一 remote 地址命中 framework cache
- 派生 `SpriteFrame` 不会无限累积
- idle window 到期后：
  - 派生资源先 release
  - 父 remote `ImageAsset` 再 release

## 推荐排查顺序

1. 先看 `getAssetRecordInfo(assetKey)`
- 重点字段：`refCount / ownerScopeIds / parentAssetKeys / state / isBackendRetained`

2. 再看 `getScopeInfo(scopeId)`
- 判断是哪一个 UI / Entity / node scope 还没释放

3. 最后看 `dumpBundleGraph()`
- 重点字段：`policy / isUnloadable / activeAssetKeys / retainedAssetKeys`

## 常见异常判定

### 现象：`refCount == 0` 但资源还没真正释放
- 若 `assetIdleReleaseSeconds > 0` 且 `isBackendRetained == true`
- 这通常是正常现象，表示正在等待 idle sweep

### 现象：bundle 一直不卸载
- 先看 `retainedAssetKeys`
- 再看 `activeAssetKeys`
- 若仍有非 bundle 资源存在，说明 bundle 被正确阻塞，不属于误判

### 现象：资源似乎释放过早
- 重点确认：
  - 是否在对象池实例仍保留时误销毁了 scope
  - 是否在节点替换资源时直接清空了业务引用
  - 是否把 `assetIdleReleaseSeconds` 配得过短

## 建议输出物

每轮压测建议保存：
- 一份 `dumpAssetGraph()` 截图或日志
- 一份 `dumpBundleGraph()` 截图或日志
- 关键资源 `getAssetRecordInfo()` 输出
- 内存曲线截图

这样后续无论是继续让 AI 排查，还是你自己对比版本差异，信息都会足够。
