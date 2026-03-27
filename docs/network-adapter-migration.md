# 网络适配扩展层迁移说明

## 背景

`fl-framework` 继续保留单入口导出：

```ts
import { net } from "fl-framework";
```

为了让网络层公共 API 和适配扩展 API 的边界更清晰，框架现在新增了：

```ts
net.adapter
```

这个命名空间专门用于承载引擎适配器、协议扩展层、高级网络接入代码会直接使用的底层类型。

## 迁移目标

不是立刻删除旧导出。

而是先统一新代码入口：

- 业务层优先使用 `net.*`
- 适配器 / 协议扩展层优先使用 `net.adapter.*`

## 当前 `net.adapter` 包含什么

当前已集中暴露：

- `BaseNetworkChannelHelper`
- `StringNetworkChannelHelper`
- `NetRequestObject`
- `NetResponseObject`
- `NetMessageCMDHandler`
- `NetMessageHandler`
- `NetSendStream`

## 推荐写法

### 1. 通道辅助器基类

旧写法：

```ts
class MyChannelHelper extends net.helper.BaseNetworkChannelHelper {
}
```

新写法：

```ts
class MyChannelHelper extends net.adapter.BaseNetworkChannelHelper {
}
```

### 2. 请求对象

旧写法：

```ts
encode(request: net.NetRequestObject)
```

新写法：

```ts
encode(request: net.adapter.NetRequestObject)
```

### 3. 响应对象

旧写法：

```ts
(messageObject as net.NetResponseObject).messageData = body;
```

新写法：

```ts
(messageObject as net.adapter.NetResponseObject).messageData = body;
```

### 4. 发送流

旧写法：

```ts
handler(sendStream: net.NetSendStream, request: net.NetRequestObject)
```

新写法：

```ts
handler(sendStream: net.adapter.NetSendStream, request: net.adapter.NetRequestObject)
```

## 适用范围

优先改用 `net.adapter.*` 的代码范围：

- 引擎适配器
- 自定义网络协议 helper
- protobuf / 二进制 / 字符串协议扩展
- 网络底层调试工具

不建议业务层大量直接依赖的对象：

- `NetRequestObject`
- `NetResponseObject`
- `NetSendStream`
- handler 注册器等底层 plumbing 类型

## 兼容策略

当前版本：

- 旧导出继续保留
- 新代码优先使用 `net.adapter.*`
- 文档和示例逐步切换到新入口

后续版本可以考虑：

1. 先在文档中把旧写法标记为“兼容保留”
2. 待真实项目迁移完成后，再评估是否收口旧直出

## 当前仓库已完成的迁移

本仓库内已经完成以下切换：

- `adapter/cocos/network/*`
- `adapter/godot/network/*`
- `adapter/unity/network/*`
- `src/network/extensions/protobuf/*` 中与适配扩展层相关的类型引用

## 结论

`net.adapter` 的作用不是增加复杂度，而是明确边界：

- `net.*` 面向项目常规网络使用
- `net.adapter.*` 面向引擎适配与高级扩展

这样后续即使继续优化网络层导出，也会更可控。
