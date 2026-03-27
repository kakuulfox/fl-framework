# 引擎接入模板

`templates/engine-bootstrap/` 提供三套最小可接入模板，目标不是直接运行，而是给项目组一个统一的落地骨架。

## 目录说明
- `cocos/framework-entry.ts`：Cocos Creator 场景启动模板。
- `cocos/project-launch-example.ts`：更接近真实项目分层方式的 Cocos 启动示例。
- `unity/framework-entry.ts`：Unity 宿主绑定模板。
- `unity/addressables-asset-bridge.ts`：Unity Addressables 资源桥接示例。
- `godot/framework-entry.ts`：Godot 宿主绑定模板。
- `godot/resource-loader-asset-bridge.ts`：Godot ResourceLoader 资源桥接示例。

## 使用方式
1. 选择目标引擎对应目录。
2. 将模板复制到项目侧，例如 `assets/scripts/framework/`、`Assets/Scripts/Framework/`、`res://scripts/framework/`。
3. 将模板中的占位实现替换为项目自己的真实桥接层。
4. 保持业务侧继续通过 `import { xxx } from "fl-framework"` 使用框架 API。

## 模板增强点
- Cocos 模板已预留 `bundleResolver`、`assetAddressResolver`、分组名称、网络参数等可覆写钩子。
- 同时提供 `cocos/project-launch-example.ts`，用于模拟旧项目里常见的 `Builtin / Custom / GameFlow` 分层启动方式。
- Unity 模板已内置 `createSampleUnityUIConfigs()`、`createSampleUnityEntityPrefabs()`、`UnityAssetBridgeStub`。
- Godot 模板已内置 `createSampleGodotUIConfigs()`、`createSampleGodotEntityPrefabs()`、`GodotAssetBridgeStub`。
- 同时提供了更接近真实项目的桥接示例：`UnityAddressablesAssetBridge`、`GodotResourceLoaderAssetBridge`。
- 这些占位实现不是给运行时直接使用的，而是给项目组复制后替换真实桥接逻辑。

## 替换清单
- 资源桥接：把引擎原生资源加载流程接到 `AssetHelper`。
- UI 实例化：把 prefab/scene 实例化逻辑接到 `UICtrlHelper`。
- 实体实例化：把 entity prefab/scene 实例化逻辑接到 `EntityHelper`。
- 网络编解码：按项目协议替换默认 JSON helper 或 bootstrap。
- 生命周期驱动：在引擎 update/shutdown 生命周期里驱动 `FLFrameworkLaunch`。

## 约定建议
- 统一业务资源语义：`bundleName + assetName`。
- UI 配置集中维护在 `UIShowConfigRegistry`。
- Entity 配置集中维护在 `EntityPrefabRegistry`。
- 启动模板只负责装配，不直接承载业务逻辑。
