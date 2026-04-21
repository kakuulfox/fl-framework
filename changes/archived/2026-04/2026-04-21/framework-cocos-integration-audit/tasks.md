---
feature: framework-cocos-integration-audit
created: 2026-04-21
optional_steps:
  - code_review
  - design_doc
---

## 任务清单

- [x] 写明检测设计：把框架本体、Cocos adapter、示例接入划成三层验证边界。
- [x] 梳理框架本体到 Cocos 示例的真实接入链路：启动入口、bootstrap options、模块创建、UI/Entity/Network/Asset/freeze 接入。
- [x] 运行根框架验证：`npm run check:adapter`、`npm run test:regression`、必要构建命令。
- [x] 检查 Cocos adapter 导出与发布产物：源码导出、dist/libs 产物、示例工程引用是否一致。
- [x] 检查 Cocos 示例工程接入配置：`framework-entry.ts`、`template-config.ts`、`template-bootstrap.json`、`import-map.json`、同步脚本。
- [x] 尝试聚焦编译或等效静态检查，区分框架接入问题与 Cocos Creator 声明噪音。
- [x] 如发现框架或 Cocos adapter 缺口，补齐代码或测试，不处理非阻塞 UI 美术问题。
- [x] 更新必要文档、`SKILL.md` 或 `examples/SKILL.md`，并重新生成 `SKILL.index.json`。
- [x] 执行 OSpec 验证并更新 `verification.md`、`review.md`。

## 产出

- 新增 `npm run check:cocos-template`，用于检查 Cocos 启动模板是否仍按框架标准流程接入。
- 新增 `docs/cocos-start-template-integration-audit.zh-CN.md`，记录三层验证边界、标准接入链路和门禁命令。
- 更新根技能、文档导航、示例导航和测试说明，并重建 `SKILL.index.json`。
