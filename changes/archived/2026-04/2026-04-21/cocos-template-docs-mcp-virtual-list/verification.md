---
feature: cocos-template-docs-mcp-virtual-list
created: 2026-04-17
status: ready_to_archive
optional_steps: []
passed_optional_steps: []
---

## 自动验证

- [x] `node .ospec/tools/build-index-auto.cjs` 可重建 `SKILL.index.json`
- [x] `ospec verify changes/active/cocos-template-docs-mcp-virtual-list` 通过
- [x] 聚焦 TypeScript 解析通过：`template-home-procedure.ts`、`template-launch-state.ts`、`template-config.ts`、`template-home-ui-ctrl.ts`、`template-splash-ui-ctrl.ts`、`template-guide-content.ts`、`template-guide-ui-ctrl.ts`
- [x] Cocos 示例工程说明页相关 MCP 复测已通过：`project_refresh_assets`、`debug_get_console_logs`、`prefab_validate_prefab`、`prefab_update_prefab`
- [x] `examples/cocos/cocos-start-template/extensions/cocos-mcp-server` 的 `npm run build` 通过

## 结构与流程核验

- [x] 首页入口已从“Cocos 启动模板 / UI 外壳”收敛为 `fl-framework` 商业框架说明入口
- [x] 示例启动链路已打通为 `FrameworkEntry.start() -> Splash UI -> Home UI -> Guide Overlay`
- [x] 自动打开框架说明页时默认进入 `启动` 章节，手动打开时默认回到 `总览`
- [x] 说明页数据源已改成整个跨引擎框架说明，不再以 MCP 或单纯 UI 控件演示为核心
- [x] 说明页控制器已落地为左侧章节目录、右侧正文虚拟列表布局
- [x] 说明页按框架 UI 接入方式落地：`TEMPLATE_UI_CONFIGS` 声明 `prefabPath/component`，`template-guide.prefab` 根节点挂 `TemplateGuideUICtrl`
- [x] 右侧正文继续使用官方 `VScrollView` 使用方式，目录切换时会重置正文滚动位置
- [x] 运行态摘要仍读取 `TemplateLaunchState`，保留配置、热更、网络、握手和顶层 UI 状态的可见性
- [x] `TabBar/startup-topic` 缺失节点已改为运行时自动补齐，不再因为 prefab 旧结构缺按钮而报错

## MCP 与 Creator 兼容核验

- [x] `prefab_edit.enterEdit` 已兼容旧消息缺失时回退到 `asset-db:open-asset`
- [x] `asset_manage.refresh` 已兼容 `refresh-asset` 的 void 返回，并在失败时回退 `reimport-asset` / 全库刷新
- [x] `component_add_component` / `component_attach_script` 已兼容 Cocos 脚本 cid 返回值
- [x] `prefab_update_prefab` 已补组件合并链路，可把脚本组件与 `Mask` / `Graphics` / `BlockInputEvents` 等持久化回 prefab
- [x] `prefab_create_prefab` 的 `cc.Label._color` 序列化已修复，避免颜色字段回退成白色
- [x] 插件版本兼容范围已调整为覆盖 Creator `3.7.4` 与 `3.8.7`
- [x] 说明页与闪屏相关 prefab 已完成 live MCP 校验；当前变更没有伪造“全部由 MCP 创建”的结果

## 非阻塞说明

- 示例工程全量 `tsc --noEmit --project examples/cocos/cocos-start-template/tsconfig.json` 仍受既有 Cocos 引擎声明、`extensions/seek-miss`、生成物与 Node 类型噪音影响；本次改动相关脚本的 focused checks 已通过。
- 仓库工作区存在大量既有改动，本次 change 仅补齐当前功能与流程收口，没有回滚或覆盖无关工作区内容。

## 结果

- [x] 可以归档
