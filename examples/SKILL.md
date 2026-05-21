---
name: examples
title: "fl-framework 示例工程"
tags: ["examples", "project", "cocos", "unity"]
---

# 示例工程

> 层级：第 2 层（多引擎示例索引）

## 示例导航

- 总览：[README.md](README.md)
- Cocos 启动模板：[cocos/cocos-start-template/README.md](cocos/cocos-start-template/README.md)
- Cocos 标准启动链路：[cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md](cocos/cocos-start-template/STARTUP-FLOW.zh-CN.md)
- Cocos 启动替换手册：[cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md](cocos/cocos-start-template/STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md)
- Cocos 业务流程替换手册：[cocos/cocos-start-template/BUSINESS-FLOW-PLAYBOOK.zh-CN.md](cocos/cocos-start-template/BUSINESS-FLOW-PLAYBOOK.zh-CN.md)
- Cocos UI 框架说明：[cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md](cocos/cocos-start-template/UI-FRAMEWORK-GUIDE.zh-CN.md)
- Cocos 项目接入手册：[cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md](cocos/cocos-start-template/PROJECT-INTEGRATION.zh-CN.md)
- Cocos 接入验收清单：[cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md](cocos/cocos-start-template/INTEGRATION-CHECKLIST.zh-CN.md)
- Cocos 热更新接入指南：[cocos/cocos-start-template/COCOS-HOT-UPDATE-GUIDE.zh-CN.md](cocos/cocos-start-template/COCOS-HOT-UPDATE-GUIDE.zh-CN.md)
- Cocos 热更新发布 SOP：[cocos/cocos-start-template/HOT-UPDATE-RELEASE-SOP.zh-CN.md](cocos/cocos-start-template/HOT-UPDATE-RELEASE-SOP.zh-CN.md)
- Cocos 启动模板接入审计：[../docs/cocos-start-template-integration-audit.zh-CN.md](../docs/cocos-start-template-integration-audit.zh-CN.md)
- Unity 启动模板：[unity/puerts-start-template/README.md](unity/puerts-start-template/README.md)

## 使用建议

- 需要看标准接入链路时，优先阅读 `STARTUP-FLOW.zh-CN.md`，再对照 `README.md`、UI 配置和运行中的说明页。
- 需要按文件级顺序替换 template 时，继续阅读 `STARTUP-REPLACEMENT-PLAYBOOK.zh-CN.md`。
- 需要把登录、选服、大厅换成真实业务时，继续阅读 `BUSINESS-FLOW-PLAYBOOK.zh-CN.md`。
- 首页运行态现在提供 Guide 接入导航入口，可直接跳到启动、接入、UI/实体、资源、网络、验证章节。
- 首页还提供 `登录范例` 入口，用于演示 `HomeProcedure -> LoginProcedure -> LobbyProcedure` 的真实业务流程切换。
- 需要确认 Cocos 示例是否仍与框架发布产物、import-map、启动入口和 UI 注册表闭环时，运行 `npm run check:cocos-template`。
- 需要看多引擎宿主接入形态时，对照 Unity 模板和 Cocos 模板的入口、宿主目录和运行方式。
- 示例工程只保留验证接入所需的最小闭环，不作为完整业务项目替代品。

## 当前 Cocos 范例补充

- `cocos-start-template` 已提供默认可见 Profiler HUD：`template-profiler` 通过 `TEMPLATE_PROFILER_UI_ID`、`ui/template-profiler`、`TemplateProfilerUICtrl` 接入，并由 `TemplateHomeProcedure` 自动打开。
- `template-profiler` 数据来自框架通用 `RuntimeProfilerModule`，用于演示 FPS、慢帧、内存、日志和结构化诊断的标准消费方式。
- `cocos-start-template` 已提供玩家可见运行诊断详情页：`template-debug` 通过 `TEMPLATE_DEBUG_UI_ID`、`ui/template-debug`、`TemplateDebugUICtrl` 接入，入口包括 Profiler “详情”、首页“运行诊断”、HUD 工具面板和快捷键 `D`。
- `template-debug` 左侧导航现在默认直接消费 `captureInspectorSnapshot().panels`，示例层只额外插入 `history` 合成页，用来证明 Cocos 页面对 profiler inspector protocol 的直接消费方式。
- `template-debug` 工具栏现在会直接调用 `RuntimeProfilerModule.executeInspectorAction()`，执行 monitor toggle、remote upload、clear logs 和 copy report，而不是在示例层重复实现动作语义。
- `bootstrapCocosFramework()` 现通过 `RuntimeProfilerModule.setHostAdapter(new CocosRuntimeProfilerRenderSampler())` 注册统一宿主 profiler contract，为后续 Godot adapter 复用同一套接线方式做准备。
- `template-debug` 包含移动端日志页签，读取 `RuntimeProfilerModule` 的日志环形缓冲，适合真机无外部控制台时排障。
- `template-debug` 的 controls panel 现在直接消费 `captureControlSnapshot()`，并通过 `updateControlValue()` 提供 category 切换、Find 搜索提示、All/Writable 过滤、Fine/Coarse 数值步进、Off/On 和 Reset，作为跨引擎 profiler control plane 的示例接线方式。
- `cocos-start-template` 热更新同时支持 `assets-manager` 和 `js` 后端；JS 后端由框架统一管理发布门控和版本槽，native 资源文件下载仅复用 `native.Downloader` 的传输与断点续传能力。

## 当前 Godot 范例补充

- `godot/godot-start-template` 现在用于验证 GodotJS 启动链路、框架 bootstrap、运行诊断面板和 Godot profile 产物。
- Godot 示例通过 `libs/fl-framework/.gdignore` 避免 GodotJS 误扫描框架 ESM/DTS 产物，真实 Godot 启动检查应使用 `npm run check:godot-commercial -- "<godot-editor-path>"`。
- Godot 适配层现在提供 `GodotResourceLoaderAssetBridge`、原生节点 handle、UI/Entity 默认 PackedScene 实例化和 mask helper；示例只保留最小接入闭环，不承载 Steam/远程资源/业务协议等项目层能力。
