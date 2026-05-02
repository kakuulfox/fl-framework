---
feature: godot-framework-integration
created: 2026-05-02
status: complete
---

## API 变更说明

本次 Godot profile 新增/补齐以下公开能力：

- `GodotResourceLoaderAssetBridge`
- `GodotResourceLoaderAssetBridgeOptions`
- `GodotNativeNodeHandle`
- `GodotNativeNodeHandleOptions`
- `instantiateGodotNativeNode`
- `disposeGodotNativeNodeLike`
- `resolveGodotNode`
- `isGodotNodeLike`
- `isGodotNativeNodeHandle`
- `reparentGodotNode`
- `ensureGodotMaskNode`
- `applyGodotMaskVisual`
- `bindGodotMaskClose`

## 行为变化

- `GodotUICtrlHelper` 未传自定义实例化函数时，会默认尝试从已加载资源创建 Godot 原生节点。
- `GodotEntityHelper` 未传自定义实例化函数时，会默认尝试从已加载资源创建 Godot 原生节点。
- `GodotUIHandle` 与 `GodotEntityHandle` 增加可选 `dispose()`，释放流程会调用原生节点释放逻辑。
- Godot/all profile 的 `fl-framework.d.ts` 会附带最小 `declare module "godot"` 声明。

## 兼容性

- 保留原有自定义 bridge/helper 注入能力。
- 默认实现只在 Godot profile 使用；core/cocos profile 不注入 Godot 声明。
