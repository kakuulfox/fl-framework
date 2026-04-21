---
name: cocos-template-docs-mcp-virtual-list
status: archived
created: 2026-04-17T00:00:00.000Z
affects: []
flags: []
---

## 背景

`examples/cocos/cocos-start-template` 里的首页和“框架说明”页原本混入了大量 UI 示例语义：首页仍像 Cocos 启动模板 / UI 外壳，说明页也曾混入 `MCP` 工具说明和顶部 tab 结构。这和当前目标不一致。

这页真正要承担的是：

- 说明 `fl-framework` 整个跨引擎框架的定位、架构、模块、接入方式和适配状态
- 把已经沉淀的文档模块组织成可阅读的商业框架索引
- 让团队能在 Cocos 示例工程里边看文档、边看运行态摘要
- 用真实 UI 结构验证长内容场景，而不是再做一页静态占位说明

同时，示例工程里确实内置了 `cocos-mcp-server`，因此本次仍应优先核验是否能通过 MCP 创建或编辑 prefab；如果编辑器链路不稳定，则需要如实回退到文件级落地，而不能假装已经全量走通。

## 目标

- 把运行中的“框架说明”页改成“左侧章节目录，右侧正文内容”的阅读布局
- 首页改成 `fl-framework` 商业框架说明入口，不再表现为单纯 Cocos 启动模板
- 说明内容聚焦 `fl-framework` 整体框架和文档模块，而不是只讲 UI 或把 `MCP` 当成说明主对象
- 保留右侧正文长内容的虚拟列表承载方式，验证长文档 / 长列表基线
- 明确记录当前 MCP 对 prefab 的真实可用范围和回退事实

## 范围

**涉及：**

- `examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-content.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-guide-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/scripts/ui/template-home-ui-ctrl.ts`
- `examples/cocos/cocos-start-template/assets/resources/ui/template-guide.prefab`
- `examples/cocos/cocos-start-template/assets/resources/ui/template-guide-item.prefab`
- 当前 change 的执行与验证文档

**不涉及：**

- 修改 `fl-framework` core / adapter 的业务语义
- 修改 `cocos-mcp-server` 插件实现
- 把运行时框架能力绑死到 MCP 工具链上

## 验收标准

- [ ] 说明页主布局为左侧目录、右侧正文，不再是顶部 tab
- [ ] 首页明确呈现为 `fl-framework` 商业框架说明入口
- [ ] 正文内容主线围绕整个框架和文档模块：总览、文档索引、模块地图、接入、资源、网络、适配、运行态
- [ ] 运行态摘要仍能显示当前示例工程的真实状态
- [ ] MCP 可用性和 prefab 落地方式有明确结论，不夸大“已全量由 MCP 创建”
