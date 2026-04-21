---
feature: cocos-template-docs-mcp-virtual-list
created: 2026-04-17
optional_steps: []
---

## 任务清单

- [x] 补齐 proposal、tasks、state，使本次 change 有独立执行容器
- [x] 在示例工程里落地 `template-guide-ui-ctrl.ts` 控制器，并接入 `VirtualScrollView`
- [x] 修复说明页动态列表在 `useDynamicSize = true` 下缺失 `getItemTypeIndexFn` 的运行时报错
- [x] 重写 `template-guide-content.ts`，把说明对象改为整个跨引擎框架和文档模块，而不是 `MCP` 或单独的 UI 主说明
- [x] 把说明页布局改成“左侧章节目录，右侧正文内容”
- [x] 把首页改成 `fl-framework` 商业框架说明入口，去掉“Cocos 启动模板 / UI 外壳”的主表达
- [x] 取消首页空白区域默认弹 Popup，避免示例继续表现成 UI 控件演示
- [x] 保留运行态摘要卡片，继续显示当前示例工程启动 / 握手 / UI 状态
- [x] 核验示例工程内置 MCP 的 prefab 能力，并记录当前只能做查询 / 校验、无法稳定深编辑的结论
- [x] 修复 MCP `prefab_edit.enterEdit`：当 `scene:enter-prefab-edit-mode` 在 Creator 3.8.7 缺失时，回退到 `asset-db:open-asset`
- [x] 修复 MCP `asset_manage.refresh`：兼容 `refresh-asset` 的 void 返回，并增加 `reimport-asset` / 全库 `refresh` 回退
- [x] 在 MCP 1.4.0 源码里补回 `prefab_edit` / `asset_manage` 兼容工具，并重新生成 `dist`
- [x] 同步 `state.json`、`review.md`、`verification.md`
