# 公共 API 兼容策略

## 目的

这份文档用于明确 `fl-framework` 在公共 API 演进上的兼容策略，特别是：

- 哪些导出视为稳定契约
- 哪些导出属于高级扩展能力
- 哪些旧入口当前仍保留，但新代码不再推荐继续依赖

## 总体原则

`fl-framework` 继续坚持单入口导入：

```ts
import { FLFrameworkLaunch, net, ui, Entity } from "fl-framework";
```

不鼓励项目和适配器依赖源码内部路径。

## 三层兼容策略

### 1. 稳定公共 API

这类 API 视为主契约：

- 根层基础设施类型
- 子系统模块接口 / 模块类
- 子系统事件参数、枚举、通用契约

策略：

- 正常按 semver 维护
- 非必要不做破坏性修改
- 如需调整，必须提供迁移说明

### 2. 高级公共 API

这类 API 对大型项目、工具链、诊断层、扩展层有价值，但层级偏低。

例如：

- 对象池内部结构
- UI / Entity 运行时信息对象
- 某些底层 helper 基类

策略：

- 继续公开
- 允许演进，但需要文档说明
- 新增能力优先归类后再导出

### 3. 兼容保留 API

这类 API 当前仍然导出，是为了保证兼容性，但新代码不再优先使用旧入口。

当前最典型的是网络层旧直出：

- `net.NetRequestObject`
- `net.NetResponseObject`
- `net.NetSendStream`
- `net.NetMessageCMDHandler`
- `net.NetMessageHandler`
- `net.helper.BaseNetworkChannelHelper`

它们当前仍然可用，但新代码应优先改用：

- `net.adapter.NetRequestObject`
- `net.adapter.NetResponseObject`
- `net.adapter.NetSendStream`
- `net.adapter.NetMessageCMDHandler`
- `net.adapter.NetMessageHandler`
- `net.adapter.BaseNetworkChannelHelper`

策略：

- 当前版本继续保留旧入口
- 文档、示例、适配器代码优先迁移到新入口
- 收集真实项目迁移情况后，再评估是否需要弱化旧入口

## 网络层具体规则

网络层现在分成两个使用面：

### `net.*`

面向：

- 业务项目常规网络使用
- 模块接入
- 事件监听
- 通用协议接口依赖

### `net.adapter.*`

面向：

- 引擎适配器
- 自定义协议层 helper
- protobuf / 二进制 / 文本协议扩展
- 高级调试与底层网络扩展

## 新增导出的审核规则

以后新增导出时，优先问三个问题：

1. 这是业务层会直接依赖的类型吗？
2. 这是适配器 / 扩展层会直接依赖的类型吗？
3. 这只是框架内部 plumbing 吗？

归类建议：

- 业务常用：放到稳定公共 API
- 适配扩展专用：优先放到子系统扩展层，例如 `net.adapter`
- 纯内部实现：默认不公开

## 当前仓库已落实的兼容动作

- 保留 `src/fl-framework.ts` 作为唯一权威入口
- `adapter/cocos` 不再直接依赖内部源码路径
- `adapter/godot` / `adapter/unity` / `adapter/cocos` 的网络 helper 统一切到 `net.adapter`
- `protobuf` 网络扩展相关底层依赖统一收敛到 `net.adapter`
- 清理了已确认的重复导出

## 后续建议

1. 在 API 文档中继续标出“稳定 / 高级 / 兼容保留 / 适配扩展”
2. 逐步让示例代码全部优先使用新入口
3. 在拿到更多真实项目样本后，再决定是否收口旧兼容导出
