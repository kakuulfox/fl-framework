---
feature: commercial-ui-framework-governance
created: 2026-04-08
optional_steps:
  - design_doc
  - adr
  - plan_doc
  - code_review
  - screenshot_freeze_spike
---

## 上下文引用
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈: [docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)
- 商业 UI 设计: [docs/design/commercial-ui-framework-spec.zh-CN.md](../../../../../docs/design/commercial-ui-framework-spec.zh-CN.md)
- 运行时协议草案: [docs/design/commercial-ui-runtime-protocol.zh-CN.md](../../../../../docs/design/commercial-ui-runtime-protocol.zh-CN.md)
- Cocos 试行方案: [docs/design/commercial-ui-cocos-trial-plan.zh-CN.md](../../../../../docs/design/commercial-ui-cocos-trial-plan.zh-CN.md)
- Task 5 实施切片: [docs/design/commercial-ui-task5-implementation-slices.zh-CN.md](../../../../../docs/design/commercial-ui-task5-implementation-slices.zh-CN.md)
- Task 5 第一批范围: [docs/design/commercial-ui-task5-first-batch.zh-CN.md](../../../../../docs/design/commercial-ui-task5-first-batch.zh-CN.md)
- 项目使用指南: [docs/project-usage-guide.zh-CN.md](../../../../../docs/project-usage-guide.zh-CN.md)

## 任务清单
- [x] Task 1. 完成 change 提案与治理边界定义
- [x] Task 2. 产出商业级 UI 架构设计文档
- [x] Task 3. 定义运行时协议扩展方案
- [x] Task 4. 设计 Cocos 第一轮试行方案
- [x] Task 5. 完成第一批最小实现与文档同步
  - `src/ui` 已支持 `uiKind / layer / defaultPauseCoveredUIForm`
  - `uiModule.openUICtrl/openUICtrlAsync` 已支持 `OpenUICtrlOptions`
  - Cocos bootstrap 已支持 `Page / HUD / Popup / Overlay / Toast` 五层 root/group
  - starter 示例已切换到 layer-driven open 主链
  - `docs/project-usage-guide.zh-CN.md` 已同步新的接入方式
- [x] Task 6. 完成验证、review 与测试报告
  - 已执行 `build / regression / jsdoc / build-script:cocos`
  - 已补齐回归测试覆盖 layer 推导、pause 默认值、五层 group
  - 已产出验证报告 [docs/commercial-ui-first-batch-validation-report-2026-04-09.zh-CN.md](../../../../../docs/commercial-ui-first-batch-validation-report-2026-04-09.zh-CN.md)
- [x] Task 7. 完成第二批运行时治理能力落地
  - `UIShowConfig` 已支持 `maskPolicy / modalPolicy / closePolicy / runtimeFeatures`
  - `IUICtrlCreateContext` 已携带完整运行时 UI 协议
  - `OpenUICtrlOptions` 已支持 policy override
  - `UIModule` 已接入 `UIModalCoordinator`
  - Cocos 已补齐 `cocos-ui-mask-helper`
  - starter popup 已切到 `Mask / Panel / Content` 结构
  - starter home 已接入跨组 modal 生命周期演示
- [x] Task 8. 完成第二批验证与文档同步
  - 已新增回归测试覆盖 policy merge 与 popup 覆盖 page 的 modal 生命周期
  - 已同步 `docs/project-usage-guide.zh-CN.md` 与 `adapter/cocos/README.md`
  - 已产出验证报告 [docs/commercial-ui-second-batch-validation-report-2026-04-09.zh-CN.md](../../../../../docs/commercial-ui-second-batch-validation-report-2026-04-09.zh-CN.md)

## 延后项
- `screenshot_freeze_spike`
  - 保持为第二批之后的性能预研项
- 宿主层统一 `BackKey / EscapeKey` 接线
- Cocos 示例工程独立 TS 环境收口

## 2026-04-09 补充进展
- [x] 宿主层 `BackKey / EscapeKey` 已通过 `cocosAdapter.closeTopmostResponsiveCocosUI(...)` 统一接线
- [x] Cocos 示例工程独立 `tsc` 校验已通过
- [x] starter 已补齐 `Popup / Overlay / Toast` 三类真实交互示例
- [x] starter `Overlay / Toast` 已收口为独立 prefab 入口，不再复用 `starter-popup`

## 2026-04-14 补充进展
- [x] Cocos 框架 bootstrap 已补齐 `uiCamera / autoCreateUICamera / uiCameraOptions` 能力
- [x] `cocosAdapter` 已公开 `getCocosFrameworkUICamera(...)`，业务层可稳定读取框架 UI 相机
- [x] `cocos-start-template` 入口已接入 UI 相机状态面板与 3D 场景下的 UI 可视化验证链路
- [x] `cocos-start-template` 首页、Popup、Overlay、Toast 示例控制器已完成 UTF-8 文案与交互整理
- [x] 已新增 Cocos UI 启动与 prefab 结构补充文档，供真实项目接入时直接复用
