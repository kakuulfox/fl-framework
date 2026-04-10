# 公共 API 使用矩阵

## 目标

这份文档基于真实消费代码，评估 `fl-framework` 当前哪些导出已经构成事实上的公共契约。
它的作用是支持导出治理，而不是破坏当前单入口分发模型。

目标导入方式仍然保持不变：

```ts
import { FLFrameworkLaunch, net, ui, asset } from "fl-framework";
```

## 样本来源

本次主要观察以下代码：

- `fl-framework/adapter/*`
- `godmud_client/assets/framework/script/*`
- `godmud_client/assets/script/*`

## 真实项目正在使用什么

### 高频稳定使用的导出

这些能力已经明确是公共 API，而不是偶然泄漏的内部实现。

#### 根层 / base 直接使用的导出

从消费代码里观察到：

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `FLSingleton`
- `Constructor`
- `FCEventHandler`
- `FLEventHandler`
- `FLEventHandlerType`
- `ReferencePool`
- `IReference`
- `FLFrameworkLinkedList`
- `Queue`
- `UUIDGenerator`
- `FLAsyncTaskQueue`
- `FLAsyncTaskRunner`
- `FLAsyncTaskBase`
- `FLAsyncTaskData`
- `FLAsyncTaskProgressor`
- `FLAsyncTaskExecuteMode`

结论：

- 这些必须继续作为稳定根层导出保留
- 它们已经被项目当作通用基础设施使用，而不只是框架内部细节
- 其中任务基础设施相关能力，后续文档与示例建议优先通过 `taskInfra` 命名空间展示

#### 命名空间方式直接使用的导出

从消费代码里观察到：

- `asset.*`
- `event.*`
- `fsm.*`
- `procedure.*`
- `http.*`
- `net.*`
- `ui.*`
- `objectPool.*`
- `mvvm.*`
- `helper.*`

结论：

- 当前命名空间设计是有效的
- 项目已经在通过单入口 + 子系统分组的方式消费框架

#### 任务命名空间的当前结论

- `task` 已经形成事实上的宽边界命名空间
- 兼容层面不应直接拆掉 `task`
- 新项目与新文档应优先使用：
  - `task`：任务模块语义
  - `taskInfra`：异步任务队列、任务池、代理任务等基础设施语义

## 当前样本还不能证明什么

当前样本项目没有直接从 `fl-framework` 导入下面这些更底层的类型，例如：

- `NetRequestObject`
- `NetResponseObject`
- `NetSendStream`
- `NetMessageCMDHandler`
- `NetMessageHandler`
- `EntityInstanceObject`

这不代表它们一定应该隐藏。
只能说明：当前应用层样本没有直接依赖它们。

## Adapter 侧发现

### 当前适配层边界问题

在调整之前，`adapter/cocos` 大量直接依赖 `src/...` 内部路径，例如：

- asset 事件参数和 handle
- `EntityModule`、`UIModule`、`NetworkModule`
- `BaseNetworkChannelHelper`
- `NetRequestObject`、`NetResponseObject`、`NetSendStream`

这才是真正的边界问题。

问题不在根入口。
问题在于适配器绕过了根入口，直接依赖内部文件布局。

### 为什么这是问题

如果适配器依赖内部源码路径，会带来这些后果：

- 内部重构成本被放大
- 发布出去的 `.d.ts` 不能真实代表框架契约
- 包入口失去权威性，变成表面存在

### 治理规则

适配器应和业务项目遵守同一层公共契约：

- 依赖 `fl-framework`
- 仓库内开发时可以指向 `src/fl-framework`
- 不要依赖 `src/**/具体文件` 这样的内部路径

## 修正后的导出建议

### Layer A：稳定公共 API

建议稳定保留并文档化：

- 项目已实际使用的根层 / base 基础能力
- 各子系统模块接口和模块类
- 各子系统枚举与事件参数
- 适配器与项目扩展代码都会依赖的 helper 契约

### Layer B：高级公共 API

建议继续公开，但文档里标记成高级能力：

- `ObjectPool`
- `ObjectPoolBase`
- `FLObject`
- `TypeNamePair`
- `ReferencePoolInfo`
- `EntityInfo`
- `UICtrlInfo`
- `FLBaseHandle`
- `net.adapter.BaseNetworkChannelHelper`

原因：

- 这些能力虽然层级偏低，但很可能被大型项目、工具链、调试工具或引擎适配代码直接使用

### Layer C：适配扩展 API / 继续观察

这层不要急着删，先作为适配扩展能力集中管理，再继续观察真实使用情况。

候选项：

- `net.adapter.NetRequestObject`
- `net.adapter.NetResponseObject`
- `net.adapter.NetSendStream`
- `net.adapter.NetMessageCMDHandler`
- `net.adapter.NetMessageHandler`
- `EntityInstanceObject`

原因：

- 它们目前更像底层 plumbing 类型
- 但网络层已经新增了 `net.adapter` 作为明确的适配扩展层，后续可以优先把适配器相关依赖收敛到这里，而不是散落在主 API 面中

## 架构结论

单入口导出策略是对的。

后续更合理的优化方向是：

1. 继续把 `src/fl-framework.ts` 当作唯一权威入口
2. 把根层导出和命名空间导出都纳入分层治理
3. 让适配器只依赖这个入口
4. 对网络层低层但有价值的类型优先放进 `net.adapter`
5. 在任何导出收口前，先看真实项目 import 数据

## 建议的下一步

如果继续推进导出治理，下一步最有价值的事情不是立刻删导出，而是：

1. 在生成文档里加入 API 层级标签
2. 明确哪些能力属于 adapter-facing extension point
3. 再收集一批真实项目样本，确认低层导出的实际价值
