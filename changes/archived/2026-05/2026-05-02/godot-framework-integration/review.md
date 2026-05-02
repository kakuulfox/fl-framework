---
feature: godot-framework-integration
created: 2026-05-02
status: reviewed
---

## 评审范围

- Godot 资源适配：`adapter/godot/asset/godot-resource-loader-asset-bridge.ts`
- Godot 原生节点运行时封装：`adapter/godot/runtime/`
- Godot UI/Entity helper 默认实例化与释放路径
- Godot UI mask helper
- Godot profile 声明注入与 release profile 打包
- Godot start template 集成检查与真实 Godot 启动检查

## Findings

- 未发现阻塞性框架级问题。
- 已知边界：远程资源下载、Steam SDK、成就/云存档、平台覆盖层、具体业务网络协议仍属于项目层或后续平台集成层，不作为本 change 的框架完成标准。
- 已知边界：`adapter/godot/types/godot.d.ts` 是框架适配所需的最小 GodotJS 类型声明，不是 Godot 全量 API 声明。

## Decision

- [x] 可以继续进入验证 / 归档准备流程
