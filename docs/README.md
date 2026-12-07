# FL-Framework 文档目录

> 版本：`v1.5.1` · [仓库主页](../README.md) · [English README](../README.en.md) · [更新日志](../CHANGELOG.md)

## 1. 项目接入与入门

| 文档 | 说明 |
| :--- | :--- |
| [project-usage-guide.zh-CN.md](project-usage-guide.zh-CN.md) | 导入约定、五层 UI 装配、截图冻结、资源作用域、配表、存储与热更新接入说明 |
| [FL-Framework-Documentation.md](FL-Framework-Documentation.md) | 模块分层结构、生命周期调度与公开接口签名参考 |
| [engine-bootstrap-templates.zh-CN.md](engine-bootstrap-templates.zh-CN.md) | Cocos Creator 3.8+、Godot 4 (GodotJS)、Unity (PuerTS) 启动器约定 |
| [cocos-ui-bootstrap-guide.zh-CN.md](cocos-ui-bootstrap-guide.zh-CN.md) | Cocos Canvas 五层根节点挂载、UICamera 与模态遮罩初始化 |
| [cocos-ui-prefab-structure-guide.zh-CN.md](cocos-ui-prefab-structure-guide.zh-CN.md) | Cocos 弹窗 `Mask -> Panel -> Content` 节点结构与组件绑定规范 |
| [project-proto-bridge-minimum-checklist.zh-CN.md](project-proto-bridge-minimum-checklist.zh-CN.md) | `fl-framework/protobuf` 协议桥接接入清单 |

---

## 2. 模块专题说明

| 领域 | 文档 | 说明 |
| :--- | :--- | :--- |
| **资源与释放** | [asset-addressing.zh-CN.md](asset-addressing.zh-CN.md)<br>[cocos-asset-release-flow.zh-CN.md](cocos-asset-release-flow.zh-CN.md)<br>[asset-runtime-validation-checklist.zh-CN.md](asset-runtime-validation-checklist.zh-CN.md) | `bundle + assetName` 逻辑寻址、引用计数、`FLAssetScope` 作用域释放与资源验收项 |
| **热更新** | [hot-update-integration-guide.zh-CN.md](hot-update-integration-guide.zh-CN.md)<br>[hot-update-framework-design.zh-CN.md](hot-update-framework-design.zh-CN.md)<br>[hot-update-commercial-readiness.zh-CN.md](hot-update-commercial-readiness.zh-CN.md) | 清单生成 CLI、预下载与激活门控、断点续传、版本回滚（Cocos / Godot / Unity） |
| **网络通信** | [network-public-export-surface.zh-CN.md](network-public-export-surface.zh-CN.md)<br>[network-adapter-migration.md](network-adapter-migration.md)<br>[network-project-validation-baseline.zh-CN.md](network-project-validation-baseline.zh-CN.md) | `WebSocket` 与字节流通道、`Notify/Request/Response/Push`、`sequence` RPC 与重连 |
| **监控与诊断** | [runtime-profiler-mobile-console.zh-CN.md](runtime-profiler-mobile-console.zh-CN.md)<br>[runtime-diagnostics-debug-module.zh-CN.md](runtime-diagnostics-debug-module.zh-CN.md)<br>[runtime-diagnostics-playbook.zh-CN.md](runtime-diagnostics-playbook.zh-CN.md) | `fl-framework/profiler` 悬浮面板、各模块 `dumpDiagnosticsSnapshot()` 快照与问题排查 |
| **多语言** | [localization-compatibility-note.md](localization-compatibility-note.md) | 多语言回退链、占位符参数替换与异步词表源接口 |

---

## 3. 构建、导出边界与架构设计

| 文档 | 说明 |
| :--- | :--- |
| [build-profiles.zh-CN.md](build-profiles.zh-CN.md) | `core / cocos / godot / unity / all` 构建目标、模块化 `esm/` 输出与 `.d.ts` 生成规则 |
| [framework-handoff.zh-CN.md](framework-handoff.zh-CN.md) | 四层架构划分与各模块实现概览 |
| [public-api-compatibility-policy.md](public-api-compatibility-policy.md) | 版本兼容策略与主包/子路径导出边界 |
| [public-api-usage-matrix.md](public-api-usage-matrix.md) | 公开符号调用范围对照表 |
| [adapter-public-export-surface.zh-CN.md](adapter-public-export-surface.zh-CN.md) | 各引擎适配层公开导出符号约束 |
| [adapter-capability-matrix.zh-CN.md](adapter-capability-matrix.zh-CN.md) | Cocos / Godot / Unity / MiniGame 适配能力矩阵 |
| [adapter-architecture-convergence.zh-CN.md](adapter-architecture-convergence.zh-CN.md) | 多端 `Helper` 与 `Driver` 职责划分 |
| [adapter-minimum-viable-standard.zh-CN.md](adapter-minimum-viable-standard.zh-CN.md) | 新增引擎适配器的交付标准 |
| [design/README.md](design/README.md) | 五层 UI 规范、运行时协议与 `Screenshot-Freeze` 设计文档 |
| [project/overview.md](project/overview.md) | [architecture.md](project/architecture.md) · [module-map.md](project/module-map.md) · [api-overview.md](project/api-overview.md) · [tech-stack.md](project/tech-stack.md) |

---

## 4. 校验基线与维护规范

| 文档 | 说明 |
| :--- | :--- |
| [automation-validation-strategy.zh-CN.md](automation-validation-strategy.zh-CN.md) | 回归测试、类型检查、`eval` 扫描、模板校验与微基准脚本说明 |
| [cocos-runtime-validation-baseline.zh-CN.md](cocos-runtime-validation-baseline.zh-CN.md) | Cocos Creator 3.8 启动模板与原生热更验收基线 |
| [godot-runtime-validation-baseline.zh-CN.md](godot-runtime-validation-baseline.zh-CN.md) | Godot 4 + GodotJS 启动模板验收基线 |
| [unity-runtime-validation-baseline.zh-CN.md](unity-runtime-validation-baseline.zh-CN.md) | Unity + PuerTS 启动模板验收基线 |
| [adapter-real-project-validation-checklist.zh-CN.md](adapter-real-project-validation-checklist.zh-CN.md) | 业务项目接入自检清单 |
| [framework-maintenance.zh-CN.md](framework-maintenance.zh-CN.md) | 新增模块、调整导出、同步模板与发版流程 |
| [source-encoding-maintenance.zh-CN.md](source-encoding-maintenance.zh-CN.md) | UTF-8 编码规范与 `check-mojibake.js` 校验 |
| [validation-deliverable-governance.zh-CN.md](validation-deliverable-governance.zh-CN.md) | 阶段性文档归档规则（历史记录见 [`archive/`](archive/)） |
| [project-ai-handoff-entry.zh-CN.md](project-ai-handoff-entry.zh-CN.md) | 仓库上下文索引 |

---

## 5. TypeDoc API 参考

- 在线地址：https://kakuulfox.github.io/fl-framework/api/ （本地路径：`docs/api/index.html`，执行 `npm run docs:api` 重新生成）。
