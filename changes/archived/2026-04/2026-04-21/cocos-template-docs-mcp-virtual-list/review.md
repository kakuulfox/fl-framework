---
feature: cocos-template-docs-mcp-virtual-list
created: 2026-04-17
status: ready_to_archive
---

## 评审范围

- Change: `cocos-template-docs-mcp-virtual-list`
- Mode: `full`
- Affects: Cocos 示例工程首页、说明页内容、说明页控制器、启动流程、MCP 兼容修复，以及本次 change 的执行文档

## Review Checklist

- [x] 实现符合 proposal 中的背景、目标和范围
- [x] 说明页已经从“工具说明 / UI 说明”切回“整个框架说明”
- [x] 首页已经从“Cocos 启动模板 / UI 外壳”切回“商业框架说明入口”
- [x] 左目录右正文布局已经落地
- [x] 运行态摘要仍然可用
- [x] MCP 和 prefab 落地方式已如实记录
- [x] MCP `prefab_edit.enterEdit` 和 `asset_manage.refresh` 已在插件代码里补兼容

## Findings

- [x] 首页已改成 `fl-framework` 商业框架说明入口，主文案聚焦文档、模块、接入、资源、网络和适配验证
- [x] 首页已取消空白区域默认弹 Popup，避免示例入口继续表现为 UI 控件演示
- [x] 启动流程已打通为 `FrameworkEntry.start() -> Splash UI -> Home UI -> Guide Overlay`
- [x] 说明页数据模型已改成整个框架主题：总览、启动、交付、架构、模块、接入、资源、UI/实体、网络、适配、验证、运行态
- [x] 说明页控制器已改成左侧目录、右侧正文虚拟列表的阅读布局，不再依赖顶部 tab 结构
- [x] 说明页控制器会隐藏历史 topic 节点，并在缺失时自动补齐新主题按钮
- [x] 右侧正文仍由官方 `VirtualScrollView` 承载，说明页本身继续作为长内容场景示例
- [x] 说明页按框架 UI 接入方式落地：`TEMPLATE_UI_CONFIGS` 声明 `prefabPath/component`，`template-guide.prefab` 根节点挂 `TemplateGuideUICtrl`
- [x] `template-guide.prefab` 已包含目录按钮、关闭按钮、正文裁剪视口、`VirtualScrollView`、`Mask` / `Graphics` / `BlockInputEvents` 等组件
- [x] 运行态摘要仍读取 `TemplateLaunchState`，保留对配置、热更、网络、握手和顶层 UI 状态的可见性
- [x] MCP 插件源码已补回 `prefab_edit` / `asset_manage` 兼容工具，并修正 `prefab_create_prefab` 的 Label 颜色序列化
- [x] 当前 change 对“预制体是否通过 MCP 创建”做了如实记录：能 live 校验和更新的走 MCP，早期遗留结构不会被伪装成纯 MCP 产物

## Decision

- [x] 无需补充修改
- [x] 可以归档
