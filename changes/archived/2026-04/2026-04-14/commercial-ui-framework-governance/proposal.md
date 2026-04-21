---
name: commercial-ui-framework-governance
status: archived
created: 2026-04-08T00:00:00.000Z
affects:
  - src/ui
  - adapter/cocos/ui
  - adapter/cocos/bootstrap
  - examples/cocos/cocos-start-template
  - docs/design
  - docs/project-usage-guide.zh-CN.md
flags:
  - multi_file_change
  - architecture_change
  - important_decision
---

## 背景

当前仓库已经具备一套可运行的 UI 基础能力：

- `UIModule` 负责 UI 打开、关闭、回收与更新
- `UIGroup` 负责同组内的栈顺序、`cover/pause/resume/uncover`
- Cocos 适配层已经支持 `UIRoot / PopupRoot / OverlayRoot`
- starter 示例已经能演示页面与弹窗的分层

但从商业项目视角看，这套能力还停留在“可运行”而不是“可治理”阶段。当前主要缺口是：

1. 缺少统一的 UI 类型定义，页面、HUD、弹框、Overlay 仍然只是约定，不是协议
2. 缺少统一的 modal 规则，遮罩、点击遮罩关闭、阻断下层输入、暂停下层逻辑都分散在业务实现里
3. 缺少跨组生命周期治理，`PopupRoot` 盖住 `UIRoot` 后，视觉上成立，但下层 Page 不会自动进入框架级 modal 状态
4. 缺少商业项目常见的“层级治理 + 生命周期语义 + 资源释放边界”一体化设计

这轮 change 的目标不是立即铺开所有引擎实现，而是先基于主流商业方案做一次架构收敛，明确一套可扩展、可落地、可在 Cocos 先试行的统一 UI 治理方案。

## 项目上下文

**项目文档：**
- 项目概览: [docs/project/overview.md](../../../../../docs/project/overview.md)
- 技术栈: [docs/project/tech-stack.md](../../../../../docs/project/tech-stack.md)
- 架构说明: [docs/project/architecture.md](../../../../../docs/project/architecture.md)
- 模块地图: [docs/project/module-map.md](../../../../../docs/project/module-map.md)
- API 总览: [docs/project/api-overview.md](../../../../../docs/project/api-overview.md)

**关联设计 / 规划文档：**
- 默认入口治理: [docs/design/default-entry-governance.zh-CN.md](../../../../../docs/design/default-entry-governance.zh-CN.md)
- 资源释放规格: [docs/asset-release-spec.zh-CN.md](../../../../../docs/asset-release-spec.zh-CN.md)
- 资源释放实施计划: [docs/asset-release-implementation-plan.zh-CN.md](../../../../../docs/asset-release-implementation-plan.zh-CN.md)
- Cocos 资源释放流程: [docs/cocos-asset-release-flow.zh-CN.md](../../../../../docs/cocos-asset-release-flow.zh-CN.md)
- 项目使用指南: [docs/project-usage-guide.zh-CN.md](../../../../../docs/project-usage-guide.zh-CN.md)

**外部参考基线：**
- Unreal CommonUI：强调分层 widget stack、top-most activation、输入路由
- FairyGUI：强调 `Window / Popup / ModalLayer` 的弹框范式
- Unity Addressables：强调加载与释放的成对关系，以及句柄/引用计数驱动的资源生命周期
- Cocos Creator Asset Manager：强调 bundle、动态资源缓存与显式释放
- UnityGameFramework：强调 `UIGroup`、被覆盖界面暂停策略与 UI 复用

这些方案虽然引擎不同，但收敛出来的共同规律很稳定：

- UI 必须有明确层级职责
- 弹框必须有统一的 modal 语义
- 下层界面如何被遮挡、暂停、冻结，必须由框架统一调度
- 资源释放要和 UI 生命周期绑定，而不是靠业务层零散调用

## 目标

- 沉淀一份面向商业项目的 UI 架构设计文档，明确分层、类型、生命周期与 modal 策略
- 为框架定义一套可跨引擎扩展的 UI 协议，而不是只为 Cocos 临时打补丁
- 明确 Cocos 作为第一试行引擎时的实现边界与落地方式
- 把“默认不截图冻结、按需升级到静态化/截图冻结”的性能策略写成标准规则
- 为后续实现阶段准备清晰的 task 拆解、验证路径和回归标准

## 范围

**涉及：**
- UI 类型与层级治理模型
- UI 生命周期语义梳理
- modal 遮罩、点击遮罩关闭、阻断输入、下层 pause/freeze 策略
- `UIShowConfig` 及配套配置扩展方向
- Cocos 试行方案与示例工程接入范围
- 相关设计文档、计划文档与验证清单

**不涉及：**
- 本轮 queued change 内直接修改全部运行时代码
- Unity / Godot 适配器同步实现
- 引入默认的截图冻结实现
- 在本轮方案阶段改动业务 UI 资源内容

## 方案方向

本 change 采用“组合式收敛”而不是照搬单一框架：

1. 吸收 CommonUI 的“分层 stack + 激活栈”思想
2. 吸收 FairyGUI 的“popup/window/modal layer”交互约定
3. 保留当前框架和 UnityGameFramework 的 `UIGroup` 栈能力
4. 结合 Addressables / Cocos 的资源释放模式，把 UI 生命周期和 asset scope 绑定

最终要形成的目标模型是：

- `Page / HUD / Popup / Overlay / Toast` 五类 UI 类型
- `layer + stack + modalPolicy + assetScope` 四维统一协议
- 默认策略不截图冻结，只做 pause / heavy effect suspend
- 对极重页面保留可选 screenshot/freeze 扩展点

## 验收标准

- [ ] 生成 UI 商业化设计文档，并明确说明主流框架对比结论与本框架的取舍
- [ ] queued change 的 proposal / tasks / verification / review / state 完整可读，能够直接在激活后继续推进
- [ ] 明确 Cocos 第一轮试行范围、非目标范围和验证方式
- [ ] 方案没有偏离当前仓库的 asset scope / adapter / example 设计方向
