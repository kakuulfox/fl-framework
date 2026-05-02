---
name: godot-framework-integration
status: archived
created: 2026-05-02T00:00:00.000Z
affects:
  - adapter/godot
  - examples/godot/godot-start-template
  - scripts
  - tests/regression
  - package.json
  - gulpfile.js
flags:
  - cross_module
  - multi_file_change
  - public_api_change
---

## 背景

`fl-framework` 正在补齐 Godot/GodotJS 接入能力。此前 Godot 示例能够启动框架骨架，但 Godot 适配层缺少可直接使用的资源加载与 UI/Entity 原生节点实例化路径，示例也暴露出 GodotJS 会扫描并尝试加载框架 ESM/DTS 产物的问题。

这次 change 用来承接当前 Godot 接入补强：把资源管理、UI/Entity 默认实例化、Godot 类型声明、发布 profile 与 Godot 示例启动校验纳入框架层，而不是只停留在示例项目内。

## 目标

- Godot 适配层提供默认可用的 `ResourceLoader` 资源加载桥接。
- Godot UI/Entity helper 在未传自定义实例化函数时，可以直接基于 `PackedScene` 或 Godot 原生 `Node` 工作。
- Godot UI 层提供基础遮罩节点创建、视觉应用和点击关闭绑定辅助。
- Godot profile 的声明文件包含适配层所需的最小 `godot` 模块类型声明。
- Godot start template 不再被 GodotJS 错误扫描加载框架 ESM/DTS 产物。
- 框架回归测试、Godot profile 构建、模板检查和真实 Godot 启动检查通过。

## 范围

**涉及：**

- `adapter/godot` 资源、UI、Entity、runtime、types 与导出入口。
- `examples/godot/godot-start-template` 示例启动模板与运行时诊断面板交互修复。
- `gulpfile.js`、release profile 脚本和 npm export/profile 校验。
- `tests/regression` 与 Godot 测试 shim。

**不涉及：**

- Unity 适配层能力评估。
- Steam SDK、成就、云存档、平台覆盖层等平台业务集成。
- 项目特定网络协议与远程资源下载策略。
- Godot 全量 API 类型声明生成；本次只补齐框架适配层需要的最小声明。

## 验收标准

- [x] Godot 资源桥接支持加载 Godot `ResourceLoader` 资源与 `PackedScene`。
- [x] Godot UI/Entity helper 能默认实例化 `PackedScene` 并挂载到宿主节点。
- [x] Godot mask helper 覆盖遮罩创建、视觉参数和关闭绑定。
- [x] Godot profile 与 all profile 的 DTS 包含 Godot 适配导出和 `declare module "godot"`。
- [x] Godot start template 真实 Godot 启动检查通过。
- [x] 框架核心、Cocos、Godot 相关回归与构建检查通过。
