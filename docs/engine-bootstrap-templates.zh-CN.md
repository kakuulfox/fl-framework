# 引擎启动模板说明

`templates/engine-bootstrap/` 提供的是“项目接入骨架”，不是可以零修改直接上线的完整业务代码。

它的目标只有两个：

1. 让不同引擎项目都按同一套启动分层接入 `fl-framework`。
2. 让项目组继续稳定使用 `import { xxx } from "fl-framework"`，而不是关心框架内部模块路径。

## 模板目录

- `templates/engine-bootstrap/cocos/framework-entry.ts`
- `templates/engine-bootstrap/cocos/project-launch-example.ts`
- `templates/engine-bootstrap/unity/framework-entry.ts`
- `templates/engine-bootstrap/unity/addressables-asset-bridge.ts`
- `templates/engine-bootstrap/godot/framework-entry.ts`
- `templates/engine-bootstrap/godot/resource-loader-asset-bridge.ts`

## 适用场景

- 新项目第一次接入框架，需要一份最小可运行骨架。
- 老项目准备从引擎耦合逻辑迁移到 `fl-framework`。
- 项目组需要统一启动顺序、统一资源语义、统一生命周期驱动方式。

## 核心思路

无论是哪种引擎，启动层都只做 4 件事：

1. 装配模块
   把 `asset / objectPool / ui / entity / network / localization` 等模块按项目需要绑定起来。
2. 绑定桥接
   把引擎原生能力通过 Adapter Helper 接进框架，例如资源加载、UI 实例化、实体实例化、网络通道。
3. 注册分组
   为 UI 和 Entity 建立稳定分组，例如 `UI / Popup / Entity`。
4. 驱动生命周期
   在引擎的 `update`、场景销毁、宿主退出等节点中调用 `FLFrameworkLaunch.update()` 与 `FLFrameworkLaunch.shutdown()`。

## 统一资源语义

框架层建议统一使用：

- `bundleName`
- `assetName`

这是跨引擎兼容的关键约束。

原因很简单：

- Cocos 常见是 `bundleName + prefabPath`
- Unity 可能最终映射到 Addressables key、AssetBundle key 或 Resources 路径
- Godot 可能最终映射到 `res://...`、PackedScene 路径或自定义资源键

项目业务层不应该知道这些差异。项目只传统一语义，具体如何落到真实引擎路径，由 `AssetAddressResolver` 和 `AssetBridge` 负责。

## Cocos 模板说明

`cocos/framework-entry.ts` 采用组件式启动，适合直接挂到 Cocos Creator 场景节点。

如果项目之前已经有比较明确的“框架内置启动 / 项目自定义启动 / 游戏流程入口”分层，也可以直接参考：

- `templates/engine-bootstrap/cocos/project-launch-example.ts`

这个模板更接近传统项目组织方式，适合从旧工程平滑迁移：

- `builtinRoot` 用于承载框架内置管理节点
- `customRoot` 用于承载项目自定义管理节点
- `initializeGameFlow()` 用于衔接 Procedure、首 UI、首请求或首场景

推荐做法：

1. 把 `uiRoot` 指到主 UI 根节点。
2. 把 `entityRoot` 指到实体挂载节点。
3. 在 `createUIConfigs()` 中维护 `UIID -> UIShowConfigRegistry`。
4. 在 `createEntityPrefabs()` 中维护 `entityAssetName -> EntityPrefabRegistry`。
5. 在 `createNetworkCodec()` 中替换默认 JSON 编解码器。

适合 Cocos 的原因：

- Cocos 本身天然是组件生命周期驱动。
- 当前仓库中的 `adapter/cocos` 已经接近可直接用的适配层。
- 项目侧只需要补自己的配置表与协议层即可。

## Unity 模板说明

`unity/framework-entry.ts` 采用宿主函数式启动，适合以下接入形态：

- Puerts / QuickJS / Jint 等 TS/JS 宿主
- C# 管理器统一驱动 Update
- Addressables / AssetBundle / Resources 任一种资源体系

模板里最关键的宿主输入有：

- `assetBridge`
- `instantiateUI`
- `instantiateEntity`
- `uiConfigs`
- `entityPrefabs`

推荐接入顺序：

1. 先实现 `UnityAssetBridge`
2. 再把 UI、Entity 的实例化函数接进来
3. 再补 UI/Entity 配置注册表
4. 最后接入网络帮助器或网络编解码器

如果项目使用 Addressables，可直接参考：

- `templates/engine-bootstrap/unity/addressables-asset-bridge.ts`

这个文件示范了如何把 `UnityResolvedAssetAddress.addressKey` 映射到项目自己的 Addressables 宿主实现。

## Godot 模板说明

`godot/framework-entry.ts` 同样采用宿主函数式启动，适合以下接入形态：

- GDScript 调用 TS/JS 运行时
- C# 宿主桥接
- Native 扩展或外层宿主管理流程

模板里的组织方式与 Unity 基本一致，区别主要在于：

- 资源最终地址通常更偏向 `res://...`
- UI / Entity 节点常通过 `reparent`、显示状态等方式进行托管
- Godot 的生命周期通常在 `_ready`、`_process`、`_exit_tree` 等阶段驱动

如果项目使用 `ResourceLoader` 或等价宿主包装层，可直接参考：

- `templates/engine-bootstrap/godot/resource-loader-asset-bridge.ts`

这个文件示范了如何把 `GodotResolvedAssetAddress.resourceKey` 映射到项目自己的资源加载宿主。

## 推荐项目目录

下面是比较稳妥的一种放置方式：

```text
Cocos:
assets/scripts/framework/framework-entry.ts

Unity:
Assets/Scripts/Framework/framework-entry.ts

Godot:
res://scripts/framework/framework-entry.ts
```

## 项目落地时必须替换的部分

下面这些地方不要直接拿模板默认实现上线：

1. 资源桥接
   把引擎真实加载流程接到 `AssetHelper`，例如 Cocos Bundle、Unity Addressables、Godot PackedScene/ResourceLoader。
2. UI 实例化
   把 prefab/scene/节点实例化逻辑接到 `UICtrlHelper`。
3. 实体实例化
   把实体创建、挂载、显隐、回收逻辑接到 `EntityHelper`。
4. 网络协议
   默认 JSON codec 仅适合联调和演示，生产环境应替换为项目协议封包。
5. 生命周期
   确保引擎每帧都驱动 `FLFrameworkLaunch.update()`，退出时调用 `FLFrameworkLaunch.shutdown()`。

## 推荐接入检查表

- 是否已经统一业务资源语义为 `bundleName + assetName`
- 是否已经集中维护 UI 注册表
- 是否已经集中维护实体注册表
- 是否已经完成引擎原生资源桥接
- 是否已经替换默认网络编解码逻辑
- 是否已经接通 Update / Shutdown 生命周期
- 是否已经避免业务代码直接依赖引擎路径细节

## 与构建 Profile 的关系

模板文件统一使用：

```ts
import { xxx } from "fl-framework";
```

这是正确用法。

原因是项目最终消费的是对应 Profile 产物，而不是仓库源码路径：

- Cocos 项目消费 `cocos` Profile
- Unity 项目消费 `unity` Profile
- Godot 项目消费 `godot` Profile

这样项目侧导入方式稳定，后续迁移项目时不会因为内部目录结构变化而改业务代码。
