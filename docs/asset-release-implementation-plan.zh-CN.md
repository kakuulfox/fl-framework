# FL-Framework 资源释放机制实施计划

> 基于文档：[asset-release-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-release-spec.zh-CN.md)
> 更新时间：2026-04-01
> 状态：计划任务已完成，当前进入真实项目验证与持续优化阶段

## 0. 当前实施进度

截至 `2026-03-31`，这份计划对应的核心任务、补充策略项、回归测试与文档收尾均已落地。

### 0.1 Phase 完成度
- `Phase 1`：已完成
- `Phase 2`：已完成
- `Phase 3`：已完成
- `Phase 4`：已完成

### 0.2 Task 完成度
- `Task 1`：已完成
- `Task 2`：已完成
- `Task 3`：已完成
- `Task 4`：已完成
- `Task 5`：已完成
- `Task 6`：已完成
- `Task 7`：已完成
- `Task 8`：已完成

### 0.3 已落地能力摘要
- `FLAssetModule` ownership 内核与统一释放入口
- Cocos release backend 与 `addRef / decRef` 对接
- UI / Entity `instance-scope` 与 `session-scope`
- 对象池淘汰释放实例 `scope`
- 节点动态资源绑定与 remote 派生资源 ownership
- asset idle sweep / bundle idle unload
- `CocosAssetScopeComponent`
- bundle policy 公开 API 与调试视图
- 诊断快照、中文文档、回归测试与 `gulp` 构建验证

### 0.4 计划完成后的后续跟进事项
以下事项仍建议继续推进，但它们不再属于本计划未完成任务：
- `Unity / Godot` 适配层进入真实项目链路验证
- 持续进行框架级 `bug / leak review`
- 根据项目接入反馈继续沉淀资源分组与释放策略约束
- 如果需要更强资源面板，可在当前诊断接口之上继续做项目侧可视化诊断层

## 1. 目标

把原本偏“加载与缓存”的资源层升级为具备统一生命周期治理能力的资源管理体系：
- 有统一 ownership 模型
- 可对接 Cocos 引用计数
- 可覆盖 UI / Entity / 对象池 / bundle / remote 资源
- 保持现有 `load*` API 兼容
- 为 Unity / Godot 适配层预留一致的释放后端接入点

## 2. 实施边界

### 2.1 本计划要做
- 资源 ownership 核心模型
- Cocos release backend
- UI / Entity / 对象池 scope 接入
- 动态资源与 remote 派生资源管理
- bundle 引用与释放控制
- 调试接口、回归测试与构建收尾

### 2.2 本计划不做
- 下载器热更新体系
- 磁盘缓存
- GPU 显存统计
- Unity / Godot 的完整项目级资源释放验证
- 项目侧资源面板产品化能力

## 3. 实施顺序

### Phase 1：Core Ownership 模型
先在 `src/asset` 内建立统一的 `AssetRecord / AssetScope / AssetLease / BundleRecord` 模型，并扩展 `FLAssetModule` 成为资源生命周期入口。

### Phase 2：接入 Cocos 与业务主链路
把 ownership 模型接入 Cocos release backend，并让 UI、Entity、对象池进入同一套 scope 生命周期。

### Phase 3：补动态资源与 bundle 卸载边界
补齐节点动态资源绑定、remote 派生资源 ownership、idle sweep 与 bundle idle unload。

### Phase 4：调试、文档、稳定化
补齐调试接口、回归测试、构建验证、bundle policy 公共策略层与文档收尾。

## 4. Task 拆解与完成情况

### Task 1
实现 `AssetRecord / AssetScope / AssetLease / BundleRecord` 核心类型。
- 状态：完成

### Task 2
扩展 `FLAssetModule`，加入 ownership 管理与 release backend 接口。
- 状态：完成

### Task 3
实现 Cocos release backend，对接 `addRef / decRef`。
- 状态：完成

### Task 4
UI 接入 `session scope / instance scope`。
- 状态：完成

### Task 5
Entity 接入 `session scope / instance scope`。
- 状态：完成

### Task 6
对象池淘汰路径接入 `instance scope dispose`。
- 状态：完成

### Task 7
动态资源与 remote 派生资源管理。
- 状态：完成

### Task 8
bundle idle unload、调试接口、文档与回归收尾。
- 状态：完成

## 5. Bundle Policy 补充计划

> 状态：已完成

### 5.1 目标
把 bundle 释放策略从“内部约定”升级为 core 层公开能力，让项目层可以显式表达：
- `Persistent`
- `IdleUnload`
- `ManualOnly`

### 5.2 TODO 完成度
- `TODO-BP1`：增加 bundle policy 枚举与公开导出，已完成
- `TODO-BP2`：扩展 `BundleRecord / IBundleRecordInfo` 策略与调试字段，已完成
- `TODO-BP3`：扩展 `IFLAssetModule` 公开 API，已完成
- `TODO-BP4`：在 `FLAssetModule` 中实现 bundle policy 运行时逻辑，已完成
- `TODO-BP5`：补充回归测试与文档，已完成

### 5.3 已落地约束
- 普通 bundle 默认策略为 `IdleUnload`
- `resources` 永远表现为 `Persistent`
- `Persistent / ManualOnly` 不参与自动卸载
- `releaseBundle(force=false)` 不允许绕过活动引用与活动缓存资源
- `dumpBundleGraph()` / `getBundleRecordInfo()` 已能返回 `policy / isUnloadable`

## 6. Bundle 调试视图补充

> 状态：已完成

已补齐以下调试字段与约束：
- `activeAssetKeys`
- `retainedAssetKeys`
- `isBackendRetained`
- 聚合诊断快照 `dumpDiagnosticsSnapshot()`

这些能力已经可用于回答以下问题：
- 当前哪些资源仍在阻塞 bundle 卸载
- 当前哪些资源还持有 native retain
- 当前整体 idle / retained / backend retained 的分布情况

## 7. 回归与验证标准

### 7.1 自动化回归
- 执行 `npm run test:regression`
- 当前回归用例总数：`163`
- 当前结果：全部通过

### 7.2 构建链路验证
- 执行 `npm run build-script:cocos`
- 当前结果：通过
- 已确认覆盖：
  - JSDoc 检查
  - adapter export 检查
  - 乱码检查
  - 回归测试
  - rollup / uglify
  - `.d.ts` 构建
  - `docs/api` 生成

## 8. 当前建议

原始“从 `Task 1 + Task 2` 开始”的建议只适用于计划初稿阶段。

按当前仓库状态，后续建议顺序如下：
1. 先做真实 Cocos 项目验证与压测复盘
2. 再补 Unity / Godot 项目级接入验证
3. 最后把验证中发现的问题拆成新的 spec / plan 单独推进

原因：
- 当前计划本身已经闭环
- 继续把新问题塞回本计划，会造成状态表达混乱
- 用新的 spec / plan 承载下一轮演进，更利于版本管理与交接

## 9. 计划完成结论

### 9.1 完成状态
- `Task 1 - Task 8`：已完成
- `TODO-BP1 - TODO-BP5`：已完成
- `Bundle 调试视图补充`：已完成
- `Diagnostics Snapshot`：已完成
- `Unity / Godot release backend` 标准注入点：已完成
- 运行时资产替换后的陈旧对象引用修复：已完成

### 9.2 结论说明
本计划对应的核心能力、补充策略项、回归测试与文档收尾均已落地，已经满足“按 `spec -> plan -> task 实施 -> review -> test report` 收口”的闭环要求。

### 9.3 后续边界
后续仍建议继续推进以下事项，但它们属于新的 follow-up 工作，而不是本计划未完成项：
- 真实项目接入验证
- 跨引擎适配一致性验证
- 持续 `bug / leak review`
