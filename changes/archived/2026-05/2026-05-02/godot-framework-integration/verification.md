---
feature: godot-framework-integration
created: 2026-05-02
status: verified
optional_steps:
  - code_review
  - design_doc
  - api_change_doc
passed_optional_steps:
  - code_review
  - design_doc
  - api_change_doc
---

## 已执行验证

- [x] `npm run check:jsdoc`
- [x] `npm run check:adapter`
- [x] `npm run test:regression`
- [x] `npm run build-script:core`
- [x] `npm run build-script:cocos`
- [x] `npm run build-script:godot`
- [x] `npm run check:godot-template`
- [x] `npm run check:release-profiles`
- [x] `npm run check:godot-commercial -- "D:\windows-editor-4.6.1-v8\godot.windows.editor.x86_64.exe"`

## 覆盖到的关键能力

- [x] `GodotResourceLoaderAssetBridge` 加载 `PackedScene`
- [x] `GodotUICtrlHelper` 将创建的 UI 节点挂载到宿主 root
- [x] `GodotUICtrlHelper` 默认从 `PackedScene` 实例化原生节点
- [x] `GodotEntityHelper` 将创建的 Entity 节点挂载到宿主 root
- [x] `GodotEntityHelper` 默认从 `PackedScene` 实例化原生节点
- [x] `ensureGodotMaskNode` / `applyGodotMaskVisual` / `bindGodotMaskClose`
- [x] `bootstrapGodotFramework` 与 Godot framework driver 启停
- [x] Godot start template 真实 GodotJS 启动与 shutdown

## 结果

- [x] 资源和 UI 适配层已测试。
- [x] 当前没有发现阻塞性的框架级 Godot 接入缺口。
- [x] `ospec verify changes\active\godot-framework-integration` 已通过。
