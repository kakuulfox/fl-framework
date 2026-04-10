# Godot 适配器

`adapter/godot` 的定位是 Godot 项目的统一宿主绑定层，用来承接 `fl-framework` 与 Godot 运行时之间的差异。

它不是最终项目成品，但已经具备“项目可继续接入”的骨架结构。

## 当前定位

适配范围主要包括：

- 资源地址统一语义与桥接入口
- 资源 retain / release backend 注入点
- UI 控制器创建与分组挂载
- Entity 创建与分组挂载
- 网络通道帮助器与默认 JSON 编解码
- 启动绑定入口 `bindGodotFrameworkAdapters`
- 完整启动入口 `bootstrapGodotFramework`
- 生命周期驱动器 `GodotFrameworkDriver`

适合以下接入形态：

- GDScript 调用外部 TS/JS 运行时
- C# 宿主桥接
- Native 扩展或其它宿主包装层

## 统一资源语义

业务层统一只传：

- `bundleName`
- `assetName`

Godot 项目里的真实资源地址可以是：

- `res://...`
- PackedScene 路径
- ResourceLoader 键
- 项目自定义资源键

这些差异不应该暴露到业务层，而应由：

- `GodotAssetAddressResolver`
- `GodotAssetBridge`

共同处理。

## 推荐接入顺序

1. 先使用默认的 `LogicalAssetAddressResolver`
2. 按项目规范实现自己的 `GodotAssetAddressResolver`
3. 实现 `GodotAssetBridge`，把真实资源加载流程接进来
4. 如需接入框架资源释放机制，实现 `GodotAssetReleaseBackend` 的 bridge hooks
5. 如果项目已有自己的宿主装配流程，用 `bindGodotFrameworkAdapters`
6. 如果项目希望一次完成默认分组与可选网络通道创建，用 `bootstrapGodotFramework`
7. 在 `bindGodotFrameworkAdapters / bootstrapGodotFramework` 中传入 `assetReleaseBackend` 或 `assetReleaseBackendOptions`
8. 用 `GodotFrameworkDriver` 或宿主自己的包装层接入 `update / shutdown`

## 资源释放说明

当前 Godot 适配器已经提供：

- `GodotAssetReleaseBackend`
- `GodotAssetReleaseBridge`
- `GodotAssetReleaseBridgeHooks`

项目侧可以把：

- `ResourceLoader` / 自定义缓存释放
- `PackedScene` 或其它资源对象回收
- bundle / 分组级卸载

统一映射到框架 ownership 生命周期，而不是继续把释放逻辑散落在宿主层各处。

## 启动模板

项目侧推荐优先参考：

- `templates/engine-bootstrap/godot/framework-entry.ts`

模板已经按最终项目使用方式写成：

```ts
import { xxx } from "fl-framework";
```

也就是项目组最终依赖的是对应 Profile 的包入口，而不是仓库内部源码路径。

## 网络说明

当前适配器提供了：

- `GodotNetworkChannelHelper`
- `GodotJsonNetworkCodec`
- `createGodotNetworkChannel`
- `GodotFrameworkDriver`

默认 JSON codec 只适合联调和原型期验证。

正式项目通常应替换：

- 协议头解析
- body 编解码
- 心跳
- 重连策略
- 宿主 socket 生命周期桥接

## 结论

`adapter/godot` 现在已经具备统一接入骨架，但仍然需要项目侧补齐 Godot 真实资源体系与宿主生命周期细节。

这个边界建议继续保留在项目层，不要把具体项目的资源规则或网络实现直接写死到框架仓库。
