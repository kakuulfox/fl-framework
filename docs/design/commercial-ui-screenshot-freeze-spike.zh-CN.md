# 商业级 UI Screenshot Freeze Spike（Cocos 第一轮）

## 1. 文档目标

这份文档用于收口 screenshot freeze 的预研结论，并明确它在框架中的正确边界：

- screenshot 能力本身是通用框架能力，不应固化为某个单一引擎 helper 的私有实现。
- adapter 负责具体截图与替身实现，UI 运行时只依赖框架抽象。
- 不支持该能力的引擎不需要强行补齐，运行时必须能够安全降级。

因此，后续如果继续推进 screenshot freeze，正确的切入方式不是“先把 Cocos 写死”，而是：
- 先定义框架层 freeze backend 抽象
- 再由 Cocos 落第一个 backend 试点
- 再由 UI 运行时统一消费该抽象

## 2. 当前现状

当前商业 UI 运行时已经具备：
- `Page / HUD / Popup / Overlay / Toast` 五层语义
- `maskPolicy / modalPolicy / closePolicy / runtimeFeatures`
- 跨组 modal 调度
- `pauseBelow`
- `suspendHeavyEffectsBelow`

当前尚未完成的能力包括：
- 通用 freeze backend 抽象
- freeze 会话调度器
- adapter 级截图替身实现
- 截图失败后的统一回退协议
- freeze 临时资源的统一释放链路

这与代码现状一致：
- `UIShowConfig.modalPolicy.freezeBelow` 目前只是预留位
- `UIModalCoordinator` 目前只计算 covered / paused / heavy-effects-suspended
- 框架还没有真正执行 screenshot freeze

## 3. 为什么 screenshot freeze 不应该直接塞进 adapter 私有 helper

如果把 screenshot freeze 先做成 `CocosUIFreezeHelper` 之类的私有能力，再让 UI 框架直接依赖它，会带来几个长期问题：

1. UI 运行时会开始感知引擎差异
- UI 核心会被迫知道某个 adapter 有没有特定 helper。
- 一旦后面接 Unity / Godot，边界会持续膨胀。

2. 不支持 freeze 的引擎会变成“缺功能”而不是“能力不可用”
- 这会把原本可选增强能力，错误地变成框架主链路依赖。

3. 截图与 modal 会被耦合到错误层次
- modal 负责“谁遮谁、谁暂停谁”。
- screenshot freeze 负责“能不能截图、怎么截图、如何恢复、如何释放”。
- 这两类职责应该拆开。

所以，screenshot freeze 虽然第一轮只在 Cocos 试点，但它的协议边界必须先放在框架层。

## 4. 更符合商业框架的设计方向

更稳的做法是三层结构：

### 4.1 框架层：定义能力抽象

建议框架层定义：
- `IUIFreezeBackend`
- `UIFreezeCapability`
- `UIFreezeRequest`
- `UIFreezeSession`
- `UIFreezeCoordinator`

这层负责：
- 定义什么叫“支持 freeze”
- 定义什么叫“允许进入 freeze 候选流程”
- 定义 freeze 失败如何自动回退
- 定义 freeze 会话何时创建、何时销毁、何时清理

### 4.2 adapter 层：实现具体引擎能力

各引擎 adapter 只负责：
- 是否能截图
- 如何生成替身节点
- 如何释放临时纹理与节点
- 如何在当前场景能力不足时返回失败

第一轮只建议 Cocos 实现：
- `CocosUIFreezeBackend implements IUIFreezeBackend`

Unity / Godot 当前不实现并不是问题，因为这是“可选增强能力”，不是框架主链路必选能力。

### 4.3 UI 框架层：只依赖抽象

`UIModule` 不应直接依赖任何引擎对象或 helper，而应：
- 继续依赖 `UIModalCoordinator` 提供 modal 结果
- 通过 `UIFreezeCoordinator` 驱动 freeze backend
- 在没有 backend 或 backend 失败时，自动回退到 `pauseBelow + suspendHeavyEffectsBelow`

这才是更像商业框架的边界。

## 5. 第一轮应该验证什么

第一轮 spike 的目标不是做完整 screenshot freeze 系统，而是验证以下判断是否成立：

1. 框架层抽象是否足够稳定
- UI 核心是否可以在不感知 Cocos 对象类型的前提下驱动 freeze。

2. Cocos backend 是否能形成最小闭环
- 单 `Page` 被 `Popup / Overlay` 覆盖时，能否成功截图、展示替身、恢复真实页面、释放临时资源。

3. 失败回退是否可靠
- 无 backend、backend 不支持、backend 运行失败三种情况下，是否都能自动退回现有 modal 行为，而不是导致 UI 打开失败。

## 6. 第一轮范围

第一轮只验证最小闭环：

1. 目标对象
- 只验证 `Page` 被 `Popup` 或 `Overlay` 覆盖时的 freeze。

2. 页面范围
- 只验证 Cocos starter 首页。

3. 截图方式
- 只验证 starter 当前的单 Canvas、单主相机链路。

4. 会话模型
- 只验证单会话、短生命周期的 screenshot freeze。
- 不做长期截图缓存池。

## 7. 第一轮明确不做的内容

第一轮不做：
- 全项目默认 freeze
- 多层 freeze 叠加
- HUD / Popup 互相 freeze
- 跨分辨率截图缓存池
- 3D 相机与 UI 相机混合场景承诺
- Unity / Godot 同步落地

## 8. 与资源释放机制的关系

freeze 产生的截图、替身节点、临时纹理，本质上都是运行时临时资源。

因此它们不应：
- 混入常规 UI prefab 资源缓存
- 依赖业务层手动 release
- 长时间挂在全局缓存里

更合理的做法是：
- 由 backend 自己管理这些临时资源
- 并把它们绑定到 freeze session 生命周期
- 在恢复或销毁时立即释放

这一点与当前资源释放架构一致：
- 资源释放是框架层协议
- adapter 负责把协议映射到引擎 retain / release
- freeze 也应沿用同样边界

## 9. 推荐的运行时流程

以“Popup 覆盖重型 Page”为例：

1. 打开 Popup。
2. `UIModalCoordinator` 计算出：
- Page 被覆盖
- `pauseBelow = true`
- `suspendHeavyEffectsBelow = true`
- `freezeBelow = true`

3. `UIFreezeCoordinator` 判断：
- 当前目标是 `Page`
- 当前页面允许进入 freeze 候选流程
- 当前 backend 已注入且 capability 支持

4. backend 创建 freeze 会话：
- 截取页面
- 创建静态替身
- 挂到统一 freeze host
- 隐藏真实页面可视节点

5. Popup 关闭时：
- backend 销毁替身与临时资源
- 恢复真实页面显示
- `UIFreezeCoordinator` 清理会话

6. 若第 3 或第 4 步失败：
- 自动回退到现有 `pauseBelow + suspendHeavyEffectsBelow`
- 不影响 UI 打开与关闭

## 10. 当前推荐结论

基于当前代码结构和商业框架长期维护要求，screenshot freeze 最优方向是：

1. 把 screenshot 能力抽到框架层协议，而不是留在 adapter 私有 helper。
2. adapter 层只负责具体实现，不支持的引擎可以不实现。
3. UI 框架只调用框架层抽象，不直接依赖引擎截图能力。
4. 第一轮只用 Cocos 做一个最小闭环 spike，验证协议、回退和资源释放是否成立。

这比“先写 Cocos 特化逻辑，再反向抽象”更稳，也更符合商业级跨引擎框架的演进方式。