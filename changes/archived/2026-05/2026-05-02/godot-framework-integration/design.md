---
feature: godot-framework-integration
created: 2026-05-02
status: complete
---

## 设计说明

Godot 接入采用“框架默认实现 + 项目可覆盖”的适配策略：

- 资源层默认走 GodotJS `ResourceLoader.load`，覆盖本地 `res://` 资源与 `PackedScene` 加载。
- 远程资源下载不在默认实现中强行绑定 Godot 节点生命周期，而是通过 `remoteLoader` hook 交给项目层注入。
- UI/Entity helper 支持自定义实例化函数；未传入时默认解析 `PackedScene.instantiate()` 或原生 `Node`。
- 原生节点统一包装为可释放 handle，释放时优先调用 `queue_free()`，避免框架层直接依赖业务节点类型。
- Godot mask helper 只提供通用遮罩创建、视觉参数和点击关闭绑定，不绑定具体 UI prefab 结构。
- `adapter/godot/types/godot.d.ts` 提供框架适配所需最小声明，并在 Godot/all profile DTS 生成时注入。

## 边界

- Godot 全量 API 类型生成不属于本次设计范围。
- Steam、成就、云存档、平台 Overlay 和具体网络协议不属于框架适配层。
- 业务资源命名、bundle/address 规则由项目通过 resolver/hook 注入。
