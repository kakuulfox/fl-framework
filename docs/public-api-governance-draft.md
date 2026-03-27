# 公共 API 治理草案

## 目标

这份草案并不是要否定单入口导入方式。

目标使用方式仍然保持不变：

```ts
import { FLFrameworkLaunch, net, ui, Entity, http } from "fl-framework";
```

真正要解决的问题是：让根入口成为一个**有治理规则的公共 API 面**，而不是被动地把内部实现类型全部透出。

## 分发前提

当前包的交付方式是：

- 一份运行时 bundle
- 一份 minified bundle
- 一份 `.d.ts`
- 消费方不应该依赖源码路径

在这个前提下，`src/fl-framework.ts` 应继续作为唯一稳定入口。

## 核心原则

保留单入口。
优化导出治理。

具体含义：

1. 项目代码和适配器代码都只依赖 `fl-framework`
2. 内部实现路径不属于公共契约
3. 公共导出需要按层级管理
4. “看起来像内部实现”不能直接成为隐藏依据，真实项目价值更重要
5. 只要公开导出，就应当视为需要版本承诺的契约

## 建议的公共 API 分层

### Layer A：稳定公共 API

这些类型应当允许绝大多数项目直接依赖。
它们应该继续从根入口公开，直接导出或通过命名空间导出都可以。

#### 运行时 / Core

建议保持公开：

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `ReferencePool`
- `FLAsyncTask`
- 常用公共数据结构与基础契约
- `queue`、`stack`、`linked-list`、`uuid-generator`

原因：

- 项目代码本来就会频繁直接使用
- 适配器同样可能依赖这些类型
- 它们属于框架面对业务的基础设施，而不是偶然泄漏的实现细节

相关入口：

- [fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts)
- [base/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/base/index.ts)

#### Asset

建议保持公开：

- `IFLAssetModule`
- `FLAssetModule`
- `IFLLoadAssetAgentHelper`
- `FLAssetHandle`
- `FLBaseHandle`
- 加载状态 / 进度枚举
- 资源事件参数命名空间

原因：

- 这部分本来就是适配器契约 + 项目运行时服务
- 项目常常需要读取 handle 和状态信息

当前导出文件：

- [asset/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/index.ts)

#### Object Pool

建议保持公开：

- `FLObjectBase`
- `IObjectPool`
- `IObjectPoolModule`
- `FLObjectPoolModule`
- `FLObjectInfo`
- 回收回调类型

原因：

- 项目方可能会为自身对象建立池化体系
- 这不只是框架内部机械结构

讨论项：

- `ObjectPool` 和 `ObjectPoolBase` 是否继续公开，要看你是否希望项目组直接实例化自定义对象池

当前导出文件：

- [object-pool/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/object-pool/index.ts)

#### UI

建议保持公开：

- `IUICtrl`
- `IUICtrlHelper`
- `IUIModule`
- `IUIGroup`
- `IUIGroupHelper`
- `UIShowConfig`
- `UIModule`
- `UIGroup`
- UI 事件参数

原因：

- UI 是一等运行时子系统
- 项目和适配器都会直接依赖这些类型

讨论项：

- `UICtrlInfo` 虽然看起来更偏内部结构，但如果项目组会用它做诊断、编辑器工具或扩展，就可以归到高级公共 API，而不是立刻隐藏

当前导出文件：

- [ui/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/index.ts)

#### Entity

建议保持公开：

- `IEntity`
- `IEntityModule`
- `IEntityGroup`
- `IEntityGroupHelper`
- `IEntityHelper`
- `EntityModule`
- `EntityGroup`
- `EntityStatus`
- Entity 事件参数命名空间

原因：

- 和 UI 一样，既是适配器契约，也是运行时服务，同时还是业务层会直接接触的概念

讨论项：

- `EntityInfo`
- `EntityInstanceObject`

这些更像框架维护的运行时信息，但某些团队可能会把它们用于调试或扩展。

当前导出文件：

- [entity/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entity/index.ts)

#### HTTP

建议保持公开：

- `IHttpModule`
- `HttpModule`
- `HttpBaseResult`
- `HttpCodeEnum`
- `HttpMethod`
- `HttpResponseType`

原因：

- 这是直接面向业务层的能力
- 项目需要完整读取结果结构与状态枚举

讨论项：

- `HttpBaseRequest` 是否保留公开，应取决于项目组是否真的会直接构造或继承它

当前导出文件：

- [http/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/http/index.ts)

#### Network

建议保持公开：

- `INetworkModule`
- `INetChannel`
- `INetChannelHelper`
- `INetSocket`
- `IMessage`
- `IResponseMessage`
- 各类 handler 接口
- 事件参数
- `NetworkModule`
- `NetworkErrorCodeEnum`、`NetChannelState`、地址族、协议枚举等
- decorator
- protobuf 扩展命名空间
- `adapter` 适配扩展命名空间

原因：

- 这是核心适配器契约
- 项目可能实现自己的协议层 helper
- 项目也可能直接监听事件参数和读取网络状态
- 适配器需要一个明确、可治理的低层扩展边界，而不是长期直接依赖散落的内部类型

当前导出文件：

- [network/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/network/index.ts)

#### FSM / Procedure / Event / Localization / MVVM

建议保持公开：

- 接口层
- 模块类
- 公共基类
- 枚举 / 事件参数 / source / storage 契约

原因：

- 这些本来就是按子系统设计出来给外部使用的 API，不是偶然导出的实现细节

当前导出文件：

- [fsm/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fsm/index.ts)
- [procedure/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/procedure/index.ts)
- [localization/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/localization/index.ts)
- [event/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/event/index.ts)
- [mvvm/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/mvvm/index.ts)

### Layer B：高级公共 API

这些导出对有经验的项目团队可能很有价值，但更适合定义成“高级能力”，而不是默认公共 API。

建议处理方式：

- 继续从 `fl-framework` 公开
- 在文档中明确标记为高级 / 扩展 API
- 不要随意改动
- 不放进初级使用文档或入门示例

候选项：

- `FLObject`
- `ObjectPool`
- `ObjectPoolBase`
- `ReferenceCollection`
- `ReferencePoolInfo`
- `FLFrameworkLinkedList`
- `TypeNamePair`
- `UICtrlInfo`
- `EntityInfo`
- `FLBaseHandle`

原因：

- 它们确实可能被用于工具、诊断、编辑器集成、性能分析或框架扩展
- 但对普通项目业务代码来说层次偏低

### Layer C：未来可内聚候选

这里不是立刻删除名单，而是后续可以讨论是否收回的对象。

候选项：

#### Network 适配扩展层

当前已经通过 `net.adapter.*` 集中暴露：

- `BaseNetworkChannelHelper`
- `StringNetworkChannelHelper`
- `NetRequestObject`
- `NetResponseObject`
- `NetMessageCMDHandler`
- `NetMessageHandler`
- `NetSendStream`

当前来源：

- [network/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/network/index.ts)

原因：

- 这些更偏协议管线和底层运行时 plumbing
- 它们对适配器和高级扩展代码有真实价值
- 将它们收拢进 `net.adapter` 后，主公共 API 和适配扩展 API 的边界会更清晰

#### Entity / UI 实例侧内部结构

后续若没有真实项目依赖，可考虑内聚：

- `EntityInstanceObject`
- `UICtrlInfo`
- `EntityInfo`

原因：

- 它们更多描述的是框架内部维护的运行时状态
- 并不是典型的业务领域概念

## 按命名空间的导出建议

### 根层直接导出

建议保留根层直接导出的高频基础能力：

- `FLFrameworkLaunch`
- `FLFrameworkModule`
- `ReferencePool`
- 异步任务类型
- 通用基础契约和工具结构

### 命名空间导出

建议项目主要通过以下方式访问子系统：

- `fsm.*`
- `event.*`
- `asset.*`
- `objectPool.*`
- `ui.*`
- `Entity.*`
- `procedure.*`
- `http.*`
- `net.*`
- `localization.*`
- `mvvm.*`

这样既保留了单入口分发模型，又能形成清晰的概念分组。

### 不要继续无节制扩大根层直出

如果类型属于某个子系统，更建议：

```ts
import { net, ui, Entity } from "fl-framework";
```

而不是不断往根层塞新的零散导出。

## Adapter 规则

适配器应与业务项目遵守同一层契约：

- 从 `fl-framework` 导入
- 不直接导入 `src/...`
- 不依赖未声明的内部文件路径

如果适配器确实需要某个当前未导出的类型，那应该触发一次导出层级讨论，而不是允许适配器绕过公共边界。

## 当前可以立刻做、且风险低的治理动作

1. 清理明显的重复导出

例如：

- `entity/index.ts` 里 `entity-instance-object` 重复导出
- `network/index.ts` 里 `i-response-message` 重复导出
- `localization/index.ts` 里同时存在 `i-localization-module` 和 `i-locallization-module`，这很可能是拼写兼容遗留，需要显式治理

2. 在文档中标记高级 API

建议在生成文档或 markdown 文档里加入简单分类：

- 稳定公共 API
- 高级公共 API
- 适配扩展 API
- 内部 / 不建议直接依赖

3. 新增导出时默认先做归类，而不是默认全部放到根入口

规则建议：

- 业务层或适配器契约需要，就公开
- 主要用于框架内部 plumbing，就先保持内部，除非存在明确外部使用场景

4. 明确每层兼容性承诺

建议：

- Layer A：按 semver 稳定承诺
- Layer B：公开但偏高级，允许演进，但需要迁移说明
- Layer C：未来可收口候选，不建议新增依赖

## 讨论清单

下面这些类型，需要结合真实项目使用情况逐个讨论，而不是先删再说。

### 很可能应该保留公开

即使第一眼看起来像内部结构，它们在项目中也可能非常有价值：

- `ObjectPool`
- `ObjectPoolBase`
- `FLObject`
- `TypeNamePair`
- `ReferencePoolInfo`
- `UICtrlInfo`
- `EntityInfo`
- `FLBaseHandle`

### 很可能未来可以隐藏

除非真实项目用例证明它们对外有稳定价值：

- `NetRequestObject`
- `NetResponseObject`
- `NetMessageCMDHandler`
- `NetMessageHandler`
- `NetSendStream`
- `EntityInstanceObject`

## 建议的下一步

不要立刻删导出。

更合理的做法是：

1. 从一到两个真实项目里统计实际 import 使用情况
2. 将真实使用情况和这份草案对照
3. 最终确认 Layer A / B / C
4. 再决定哪些导出可以收口

这样得到的是基于真实消费数据的公共 API 契约，而不是一次风格化清理。
