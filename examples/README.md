# Examples

这个目录用于存放 `fl-framework` 的多引擎接入示例工程。

示例工程的目标不是提供完整业务项目，而是提供：

- 可直接打开的最小宿主工程
- 框架接入基线
- 适配器验证入口
- 后续文档、测试和验证报告的落地点

## 当前已收录

- `cocos/cocos-start-template`
  - 以 Cocos Creator 3.8.7 为基线的商业启动模板
  - 已接入 `fl-framework` Cocos 适配层
  - 打开场景即可完成框架启动
  - UI 配置示例默认使用 `ccclass` 字符串组件名，减少接入配置中的脚本导入
  - 已补充项目改造接入手册 `PROJECT-INTEGRATION.zh-CN.md`
  - 已补充项目接入验收清单 `INTEGRATION-CHECKLIST.zh-CN.md`
- `unity/puerts-start-template`
  - 基于 `puerts` 官方 Unity 启动模板整理的示例工程
  - 用于验证 Unity 侧框架接入链路

## 目录约束

- 示例目录只保留能复现接入流程所需的最小文件
- 引擎生成目录尽量不纳入仓库，除非当前验证链路确实依赖
- 如果示例工程新增公开接口、配置入口或启动脚本，必须补齐中文注释与说明文档
