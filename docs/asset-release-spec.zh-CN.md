# FL-Framework 资源释放机制 Spec
> 更新时间：2026-04-01
> 状态：已完成首轮落地，进入真实项目验证与持续优化阶段

## 0. 当前状态
截至 `2026-04-01`，资源释放机制已经不再是设计稿，而是框架已落地的核心运行时能力。

当前已完成的能力包括：
- `FLAssetModule` 已从“加载缓存器”升级为“资源生命周期治理入口”
- 已建立统一的 `AssetRecord / AssetScope / AssetLease / BundleRecord` 运行时模型
- 已支持 `load`、`retain/bind`、`release/disposeScope` 三段式资源语义
- Cocos 适配层已接入 `addRef / decRef` 释放后端
- UI / Entity 已接入 `instance scope / session scope` 生命周期
- 对象池淘汰路径已接入实例级 scope 释放
- 已支持节点动态资源绑定与 remote 派生资源 ownership 追踪
- 已支持 idle sweep、bundle idle unload、bundle policy 与诊断快照
- Unity / Godot 已具备资源释放后端的标准注入点

如果需要查看“当前 Cocos 主链路实际怎么跑”的工程化说明，而不是抽象 spec，可直接参考：
- [cocos-asset-release-flow.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-asset-release-flow.zh-CN.md)

这份 spec 当前的作用不再是“讨论要不要做”，而是：
- 明确这套机制为什么这样设计
- 固化已经落地的架构边界与使用约束
- 为真实项目验证、跨引擎收敛和后续增强提供统一基线

## 1. 背景与问题
跨引擎框架里的资源系统，不能只解决“能不能加载”，还必须解决“谁在持有、什么时候释放、释放后如何验证”。

在这一轮机制落地前，资源层主要存在以下问题：
- Core 层偏重缓存与读取，缺少统一 ownership 语义
- 引擎适配层主要解决加载，不足以统一表达 retain / release / unload bundle
- UI / Entity / 对象池 / 动态资源的释放时机容易分散在各自模块里
- 业务层如果自己手写 `addRef / decRef`，会逐渐把引擎差异重新暴露出来
- 缺少统一诊断手段，排查资源泄漏成本高

因此本轮设计目标不是做一个“更复杂的加载器”，而是建立一套适合 `fl-framework` 的统一资源生命周期治理模型。

## 2. 设计目标
这套机制需要同时满足以下目标：
- 能服务当前 Cocos 主链路
- 不把 Cocos 的实现细节硬编码进 core
- 能为 Unity / Godot 保留一致的适配入口
- 能覆盖 UI、Entity、对象池、动态资源、remote 资源、bundle 卸载
- 项目侧默认安全，不因误释放导致运行时问题
- 对项目调试友好，能快速回答“为什么这个资源没有释放”

## 3. 设计原则
### 3.1 ownership 优先，缓存其次
缓存不等于持有。

框架必须区分：
- 资源是否已加载到缓存
- 当前是否仍被 owner 持有
- 是否还能进入 idle 或真正物理释放

### 3.2 core 管逻辑引用，adapter 管宿主释放
Core 负责：
- 资源记录
- 作用域与租约
- 引用计数与 owner 关系
- bundle 释放判定
- 调试信息聚合

Adapter 负责：
- retain / release 到宿主引擎的真实映射
- bundle unload 的宿主调用
- remote / 派生资源的宿主级释放桥接

### 3.3 默认保守，不默认激进释放
默认策略应优先避免误释放正在使用中的资源。

只有在以下条件同时满足时，框架才允许物理释放：
- 没有逻辑 owner
- 不再被 scope 持有
- 不被策略保留
- bundle 也满足卸载条件

### 3.4 上层模块统一进入同一套 ownership 模型
UI、Entity、对象池、节点动态绑定、普通资源加载，最终都要收敛到统一的：
- `AssetRecord`
- `AssetScope`
- `AssetLease`
- `BundleRecord`

而不是每个模块各自维护一套释放规则。

### 3.5 同时支持显式持有与作用域自动释放
框架要兼容两类使用方式：
- 显式持有：适合工具层、预加载、长期缓存、复杂业务控制
- scope 自动释放：适合 UI、Entity、节点生命周期、临时任务

## 4. 核心模型
### 4.1 AssetRecord
表示一份已加载资源在框架中的统一运行时身份。

建议理解为“资源总账”。

核心职责：
- 唯一标识资源
- 跟踪逻辑引用计数
- 记录 owner scope
- 记录 parent / child 派生关系
- 记录所属 bundle
- 记录当前状态与最近访问时间
- 作为调试查询的核心节点

### 4.2 AssetScope
表示一组资源 ownership 的集合。

常见 scope：
- UI 实例 scope
- UI 会话 scope
- Entity 实例 scope
- Entity 会话 scope
- 节点动态资源 scope
- 预加载 scope
- 临时任务 scope
- 业务手动创建 scope

`scope.dispose()` 的语义是“释放这个 scope 持有的所有 ownership”，而不是“直接清空缓存”。

### 4.3 AssetLease
表示一次显式持有关系。

适用于：
- 框架内部建立明确的 retain / release 边界
- 项目侧拿到句柄后做手动释放
- 把 ownership 从“隐式计数”变成“可跟踪对象”

### 4.4 BundleRecord
表示 bundle 维度的运行时状态。

核心职责：
- 记录 bundle 当前持有的资源集合
- 判断 bundle 是否允许自动卸载
- 输出 bundle 调试信息
- 作为 idle unload 与手动 release 的判定依据

## 5. 资源生命周期语义
### 5.1 `load` 只代表加载，不代表持有
`loadAsset / loadPrefab / loadRemote / loadBundle` 的语义只是把资源加载进框架缓存或宿主对象中。

它不天然等价于“业务正在长期持有”。

### 5.2 `retain/bind` 才会增加 ownership
以下行为会增加逻辑持有：
- 显式 retain / acquire
- scope 绑定
- 节点动态绑定
- UI / Entity 在实例或会话范围内建立 ownership

以下行为不会增加持有：
- `getAsset()`
- 纯查询接口
- 调试接口

### 5.3 `release/disposeScope` 释放 owner，而不是直接删缓存
资源释放分两段：
- 第一段：释放逻辑 owner，减少 `refCount`
- 第二段：在满足策略条件后，由 adapter 执行真实物理释放

### 5.4 资源状态机
资源状态建议统一表现为：
- `Loading`
- `Loaded`
- `Retained`
- `Idle`
- `Releasing`
- `Released`

典型状态流转：
- 加载成功进入 `Loaded`
- 首次被 owner 持有后进入 `Retained`
- 引用归零但仍保留缓存时进入 `Idle`
- 触发后端释放时进入 `Releasing`
- 释放完成后进入 `Released`

## 6. Bundle 释放语义
### 6.1 默认策略
当前默认策略为：
- 普通 bundle：`IdleUnload`
- `resources`：始终视为 `Persistent`

### 6.2 公开策略
当前已公开三种 bundle policy：
- `Persistent`：常驻，不参与自动卸载
- `IdleUnload`：在满足条件时可自动卸载
- `ManualOnly`：只允许业务主动释放，不参与自动卸载

### 6.3 bundle 可卸载判定
bundle 允许卸载的前提包括：
- 没有活动 owner
- 没有仍被缓存且阻塞卸载的资源
- 当前策略允许卸载
- 不属于保留类 bundle

`releaseBundle(force = false)` 不允许绕过活动引用与活动缓存的安全边界。

## 7. 适配器边界
### 7.1 Cocos
Cocos 是当前主验证链路，要求最完整。

当前已具备：
- `addRef / decRef` 释放后端
- `CocosAssetScopeComponent` 节点生命周期兼容层
- 动态资源绑定接口
- remote `ImageAsset -> SpriteFrame` 派生 ownership 管理
- bundle unload 与诊断透传

### 7.2 Unity / Godot
Unity / Godot 当前已具备标准资源释放后端注入点，但真实项目验证深度仍低于 Cocos。

这意味着：
- 架构方向已统一
- 工程级可用性仍需真实项目验证继续补齐

## 8. 业务模块接入要求
### 8.1 UI
UI 需要区分：
- `instance scope`：跟随实例对象池生灭
- `session scope`：跟随一次打开/关闭会话生灭

要求：
- UI 关闭不应误释放仍由对象池复用的 prefab
- UI 真正淘汰实例时，必须释放实例级 ownership

### 8.2 Entity
Entity 与 UI 采用同类模型：
- 实例级持有
- 会话级持有
- 对象池淘汰时释放实例 scope

### 8.3 节点动态资源
节点侧动态换图、换材质、remote 图赋值等场景，需要通过绑定接口建立 ownership，而不是项目层零散手写宿主 retain/release。

### 8.4 对象池
对象池是框架一级公民。

要求：
- 对象回收进池，不等于资源可立即释放
- 只有实例真正被淘汰时，实例相关 ownership 才进入释放流程

## 9. 调试与诊断
当前调试能力必须能回答以下问题：
- 某个资源为什么还没释放
- 当前是谁在持有它
- 它依赖了哪些父资源或派生资源
- 哪个 bundle 仍被阻塞卸载
- 当前整体 retained / idle / backend retained 分布如何

当前已提供的主要接口包括：
- `getAssetRecordInfo()`
- `getBundleRecordInfo()`
- `getScopeInfo()`
- `dumpAssetGraph()`
- `dumpBundleGraph()`
- `dumpDiagnosticsSnapshot()`

## 10. 验收标准
以下验收标准已作为本轮完成口径：
- acquire / release 的逻辑引用计数正确
- 多 scope 持有同一资源时不会误释放
- UI close 不误释放 pooled prefab
- 对象池淘汰实例后 prefab 可正确释放
- Entity hide / destroy 的释放路径正确
- 动态资源替换后旧资源可正确释放
- remote 派生资源可正确释放
- bundle 只在满足条件时卸载
- `Persistent / IdleUnload / ManualOnly` 策略边界正确
- 调试接口能够输出 owner 链、bundle 视图与聚合诊断快照

## 11. 当前结论
按当前仓库状态，这一轮资源释放机制已经完成首轮架构落地与自动化回归收口。

当前不再属于本 spec 未完成项，而属于下一轮 follow-up 的工作包括：
- Cocos 真实项目压测与长会话验证
- Unity / Godot 真实项目接入验证
- 更完整的项目侧资源可视化面板
- 结合项目实际资源规范继续沉淀 bundle / 分组策略

## 12. Out of Scope
本轮明确不包含：
- 热更新下载与磁盘缓存体系
- GPU 显存精确统计
- 引擎编辑器级资源分析面板
- Unity / Godot 的完整端到端项目验证
- 项目私有资源分组规范产品化
