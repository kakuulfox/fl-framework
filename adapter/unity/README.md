# Unity 适配器

`adapter/unity` 的定位不是“纯示意代码”，而是一层可继续落地的 Unity 宿主绑定骨架。

它的职责是把 `fl-framework` 的统一运行时语义，映射到 Unity 项目自己的资源、UI、实体和网络实现上。

## 当前定位

适配范围主要包括：

- 资源地址统一语义与桥接入口
- 资源 retain / release backend 注入点
- UI 控制器创建与分组挂载
- Entity 创建与分组挂载
- 网络通道帮助器与默认 JSON 编解码
- 启动绑定入口 `bindUnityFrameworkAdapters`
- 完整启动入口 `bootstrapUnityFramework`
- 生命周期驱动器 `UnityFrameworkDriver`

它适合以下宿主形态：

- Puerts
- QuickJS
- Jint
- 其它由 C# 宿主驱动 TS/JS 的运行方式

## 统一资源语义

业务层统一只传：

- `bundleName`
- `assetName`

Unity 项目里真实资源地址可以是：

- Addressables key
- AssetBundle key
- Resources 路径
- 项目自定义资源键

这些差异不应该暴露到业务层，而应由：

- `UnityAssetAddressResolver`
- `UnityAssetBridge`

共同处理。

## 推荐接入顺序

1. 先使用默认的 `LogicalAssetAddressResolver`
2. 按项目规范实现自己的 `UnityAssetAddressResolver`
3. 实现 `UnityAssetBridge`，把 Addressables / AssetBundle / Resources 的真实加载流程接进来
4. 如需接入框架资源释放机制，实现 `UnityAssetReleaseBackend` 的 bridge hooks
5. 如果项目已有自己的宿主装配流程，用 `bindUnityFrameworkAdapters`
6. 如果项目希望一次完成默认分组与可选网络通道创建，用 `bootstrapUnityFramework`
7. 在 `bindUnityFrameworkAdapters / bootstrapUnityFramework` 中传入 `assetReleaseBackend` 或 `assetReleaseBackendOptions`
8. 用 `UnityFrameworkDriver` 或宿主自己的包装层接入 `update / shutdown`

## 资源释放说明

当前 Unity 适配器已经提供：

- `UnityAssetReleaseBackend`
- `UnityAssetReleaseBridge`
- `UnityAssetReleaseBridgeHooks`

也就是说，项目侧现在可以把：

- Addressables `Release`
- AssetBundle `Unload`
- 自定义资源引用计数

统一挂到框架 ownership 生命周期上，而不是只做加载、不做释放。

## 启动模板

项目侧推荐优先参考：

- `templates/engine-bootstrap/unity/framework-entry.ts`

这个模板已经按最终项目使用方式写成：

```ts
import { xxx } from "fl-framework";
```

也就是项目组最终不需要依赖仓库源码路径，而是直接依赖编译后的 `fl-framework` 包入口。

## 网络说明

当前适配器提供了：

- `UnityNetworkChannelHelper`
- `UnityJsonNetworkCodec`
- `createUnityNetworkChannel`
- `UnityFrameworkDriver`

其中默认 JSON codec 只适合联调和基础验证。

生产项目通常仍然需要替换：

- 协议头
- body 编解码
- 心跳
- 重连策略
- socket 生命周期桥接

## 结论

`adapter/unity` 现在已经能承担“统一接入层骨架”的职责，但距离“不同 Unity 项目零改动直接可用”还差项目自己的宿主桥接实现。

这属于正常边界，不建议把 Unity 项目的真实资源体系或 socket 细节直接固化进框架仓库。
