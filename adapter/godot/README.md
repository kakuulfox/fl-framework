# Godot 适配器

`adapter/godot` 的定位是 Godot 项目的统一宿主绑定层，用来承接 `fl-framework` 与 Godot 运行时之间的差异。

它不是最终项目成品，但已经具备 GodotJS 项目可直接使用的默认资源与 UI 接入路径。

## 当前定位

适配范围主要包括：

- 资源地址统一语义与桥接入口
- 基于 GodotJS `ResourceLoader` 的默认资源桥接
- 资源 retain / release backend 注入点
- PackedScene / Node 默认实例化、UI 控制器创建与分组挂载
- PackedScene / Node 默认实例化、Entity 创建与分组挂载
- Godot Control 遮罩节点创建、显示与点击关闭绑定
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
2. GodotJS 项目可直接使用 `GodotResourceLoaderAssetBridge`
3. 如果项目资源路径不是 `resourceKey` 直连 `res://...`，按项目规范实现自己的 `GodotAssetAddressResolver`
4. UI 与 Entity 如果使用 `PackedScene` 或原生 `Node`，`GodotUICtrlHelper / GodotEntityHelper` 可以不传实例化函数
5. 如需接入框架资源释放机制，实现 `GodotAssetReleaseBackend` 的 bridge hooks
6. 如果项目已有自己的宿主装配流程，用 `bindGodotFrameworkAdapters`
7. 如果项目希望一次完成默认分组与可选网络通道创建，用 `bootstrapGodotFramework`
8. 在 `bindGodotFrameworkAdapters / bootstrapGodotFramework` 中传入 `assetReleaseBackend` 或 `assetReleaseBackendOptions`
9. 用 `GodotFrameworkDriver` 或宿主自己的包装层接入 `update / shutdown`

## GodotJS 默认实现

Godot profile 现在提供了以下可直接使用的默认适配：

- `GodotResourceLoaderAssetBridge`：使用 GodotJS `ResourceLoader.load` 加载资源与 PackedScene
- `GodotNativeNodeHandle`：把 Godot `Node` 包装为框架 UI / Entity 可操作句柄
- `instantiateGodotNativeNode`：支持从 `PackedScene` 实例化，或直接包装已有 `Node`
- `ensureGodotMaskNode / applyGodotMaskVisual / bindGodotMaskClose`：提供标准遮罩节点创建与交互绑定

远程资源加载仍然需要项目传入 `remoteLoader`，因为 Godot 的 `HTTPRequest` 需要依附场景树节点，具体生命周期通常应由项目控制。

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

`adapter/godot` 现在已经具备资源加载、PackedScene 实例化、UI / Entity 挂载释放、遮罩节点等默认 GodotJS 能力。

仍建议把项目资源命名规则、远程资源下载、正式网络协议、平台 SDK 与存档成就等业务相关能力留在项目层，不要写死到框架仓库。
