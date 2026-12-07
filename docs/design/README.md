# 架构与商业级专题设计文档集

> 返回 [文档中心总导航](../README.md) · [仓库主 README](../../README.md)

本目录收录 `fl-framework` 在商业级 UI 协议、截图冻结降载（Screenshot-Freeze）与默认入口治理方面的核心设计规范：

| 设计文档 | 说明 |
| :--- | :--- |
| [框架商业级功能设计闭环](framework-commercial-design-closure.zh-CN.md) | 框架迈向商业项目交付的整体模块边界与能力闭环总结 |
| [默认入口导出治理规范](default-entry-governance.zh-CN.md) | `fl-framework` 主包、各引擎 Profile 与按需子路径的公开导出治理原则 |
| [商业级 UI 框架规范](commercial-ui-framework-spec.zh-CN.md) | 五层语义栈（`Page / HUD / Popup / Overlay / Toast`）、遮罩、模态与返回键关闭规范 |
| [商业级 UI 运行时协议](commercial-ui-runtime-protocol.zh-CN.md) | 页面导航栈、重复打开策略、生命周期钩子与跨层协调器协议 |
| [UI Screenshot-Freeze 技术预研](commercial-ui-screenshot-freeze-spike.zh-CN.md) | 全屏弹窗覆盖底层重度场景时的截图替身降载可行性与回退边界分析 |
| [UI Screenshot-Freeze 实施方案](commercial-ui-screenshot-freeze-implementation-plan.zh-CN.md) | `FreezeRoot` 层级排布、`UIFreezeCoordinator` 会话管理与宿主后端实现方案 |
| [商业级 UI Cocos 试点方案](commercial-ui-cocos-trial-plan.zh-CN.md) | 在 Cocos Creator 3.8 启动模板中落地五层 UI 与弹窗冻结的实施方案 |
| [商业级 UI 首批编码范围](commercial-ui-task5-first-batch.zh-CN.md) | 核心 UI 协议首批最小可交付切片定义 |
| [商业级 UI 实现切片拆解](commercial-ui-task5-implementation-slices.zh-CN.md) | 核心层、Cocos 适配层与启动模板的分步实施切片记录 |
