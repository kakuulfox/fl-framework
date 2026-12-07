# FL-Framework 文档中心

> 对应版本：`v1.5.0` · 返回 [仓库主 README](../README.md) · [English README](../README.en.md) · [版本更新日志](../CHANGELOG.md)

欢迎查阅 `fl-framework` 官方文档中心。为方便不同角色的开发者快速定位内容，所有文档按**新手接入、核心专题、架构构建、验收排障**四大维度组织如下：

---

## 1. 🚀 新手必读与多端接入

如果你是第一次将 `fl-framework` 接入业务项目，推荐按以下顺序阅读：

| 文档 | 适用对象 | 内容概要 |
| :--- | :--- | :--- |
| [项目接入与使用指南](project-usage-guide.zh-CN.md) | 业务研发 / 客户端主程 | **首选必读**：导入规范、五层 UI 栈装配、截图冻结、资源作用域、配表、防篡改存档与跨端热更实战 |
| [框架架构与 API 速查手册](FL-Framework-Documentation.md) | 全体客户端研发 | 18 个核心模块 + 6 个按需子包的分层模型、生命周期调度与高频公开接口签名速查 |
| [多引擎启动模板说明](engine-bootstrap-templates.zh-CN.md) | 引擎接入负责人 | Cocos Creator 3.8+、Godot 4 (GodotJS)、Unity (PuerTS) 三端 `Driver` 启动器的统一约定 |
| [Cocos UI 启动装配指南](cocos-ui-bootstrap-guide.zh-CN.md) | Cocos 研发 | Canvas 五层根节点挂载、UICamera 与模态遮罩初始化细则 |
| [Cocos UI Prefab 结构规范](cocos-ui-prefab-structure-guide.zh-CN.md) | Cocos 研发 / UI 拼接 | 标准弹窗 `Mask -> Panel -> Content` 节点层级与控制器绑定规范 |
| [项目侧 Proto 协议桥接清单](project-proto-bridge-minimum-checklist.zh-CN.md) | 网络 / 协议研发 | 基于 `fl-framework/protobuf`（零 `eval`）接入业务协议编解码的最小步骤清单 |

---

## 2. 📦 核心模块深度专题

| 专题领域 | 文档链接 | 核心解决的问题 |
| :--- | :--- | :--- |
| **资源寻址与防泄漏释放** | [资源逻辑寻址约定](asset-addressing.zh-CN.md)<br>[Cocos 资源释放全链路解析](cocos-asset-release-flow.zh-CN.md)<br>[资源运行时验收清单](asset-runtime-validation-checklist.zh-CN.md) | `bundle + assetName` 统一寻址、`O(1)` 引用计数、`FLAssetScope` 作用域回收与动态图集释放 |
| **跨引擎差分热更新** | [热更新接入指南](hot-update-integration-guide.zh-CN.md)<br>[热更新框架架构设计](hot-update-framework-design.zh-CN.md)<br>[热更新商业化能力评估](hot-update-commercial-readiness.zh-CN.md) | 差分清单生成 CLI、预下载/门控激活、MD5 断点续传、启动失败自动回滚（Cocos / Godot `.pck` / Unity） |
| **网络通道与协议迁移** | [网络公开导出面说明](network-public-export-surface.zh-CN.md)<br>[网络适配器迁移说明](network-adapter-migration.md)<br>[网络层项目验收基线](network-project-validation-baseline.zh-CN.md) | `WebSocket` 与 `Stream` 拆包、`Notify/Request/Response/Push`、`sequence` 超时 RPC 与心跳重连 |
| **真机性能监控与排障** | [移动端性能监控悬浮台手册](runtime-profiler-mobile-console.zh-CN.md)<br>[运行时诊断模块说明](runtime-diagnostics-debug-module.zh-CN.md)<br>[线上与真机排障实战手册](runtime-diagnostics-playbook.zh-CN.md) | 游戏内 `fl-framework/profiler` 悬浮 HUD、全模块 `dumpDiagnosticsSnapshot()` 快照与泄漏排查 |
| **多语言兼容说明** | [Localization 兼容性说明](localization-compatibility-note.md) | 多语言回退链、占位符参数替换与异步词表源扩展 |

---

## 3. 🏗️ 构建体系、导出契约与架构设计

面向框架维护者、打包流水线负责人与跨端架构师：

| 文档 | 内容概要 |
| :--- | :--- |
| [多 Profile 构建与摇树指南](build-profiles.zh-CN.md) | `core / cocos / godot / unity / all` 5 套隔离产物、模块化 `esm/` 摇树与纯净 `.d.ts` 构建机制 |
| [架构总览与版本交接](framework-handoff.zh-CN.md) | 四层架构划分、`v1.5.0` 核心性能硬化指标与多端演进全景 |
| [公开 API 兼容性策略](public-api-compatibility-policy.md) | 语义化版本承诺、主入口与子路径导出稳定性边界 |
| [公开 API 使用矩阵](public-api-usage-matrix.md) | 业务允许直接调用的公开符号与内部实现边界对照表 |
| [适配器公开导出面治理](adapter-public-export-surface.zh-CN.md) | 各引擎适配器允许暴露给业务层的符号范围（由 `npm run check:adapter` 强制守护） |
| [适配器能力对齐矩阵](adapter-capability-matrix.zh-CN.md) | Cocos / Godot / Unity / MiniGame 四端适配能力横向对比 |
| [适配器架构收敛说明](adapter-architecture-convergence.zh-CN.md) | 多端 `Helper` 与 `Driver` 职责收敛设计 |
| [适配器最小可用标准](adapter-minimum-viable-standard.zh-CN.md) | 新增其它游戏引擎适配层时的最低交付标准 |
| [商业 UI 与入口治理设计集](design/README.md) | 五层商业 UI 规范、运行时协议与 `Screenshot-Freeze` 截图冻结设计文档 |
| [工程结构与模块映射速览](project/overview.md) | [架构简图](project/architecture.md) · [模块映射](project/module-map.md) · [API 概览](project/api-overview.md) · [技术栈](project/tech-stack.md) |

---

## 4. ✅ 质量门禁、真机基线与仓库维护

| 文档 | 内容概要 |
| :--- | :--- |
| [自动化校验与门禁策略](automation-validation-strategy.zh-CN.md) | 回归测试、类型门禁、`0 eval` 制品扫描、模板集成校验与 V8 基准门禁说明 |
| [Cocos 运行时验收基线](cocos-runtime-validation-baseline.zh-CN.md) | Cocos Creator 3.8 启动模板与原生热更验收标准 |
| [Godot 运行时验收基线](godot-runtime-validation-baseline.zh-CN.md) | Godot 4 + GodotJS 商业启动模板验收标准 |
| [Unity 运行时验收基线](unity-runtime-validation-baseline.zh-CN.md) | Unity + PuerTS 启动模板验收标准 |
| [真实项目接入验收清单](adapter-real-project-validation-checklist.zh-CN.md) | 下游业务工程接入后的逐项自检核对单 |
| [框架日常维护指南](framework-maintenance.zh-CN.md) | 新增模块、修改导出、同步模板与发版流程规范 |
| [源码编码与防乱码规范](source-encoding-maintenance.zh-CN.md) | UTF-8 编码约束与 `check-mojibake.js` 校验说明 |
| [验收交付物治理约定](validation-deliverable-governance.zh-CN.md) | 测试报告与阶段性设计文档归档规则（历史阶段稿已归档至 [`archive/`](archive/)） |
| [协作与维护快速入口](project-ai-handoff-entry.zh-CN.md) | 面向新加入维护者与研发助手的上下文快速索引 |

---

## 5. 📖 自动生成 TypeDoc API 字典

- 本地打开 **`docs/api/index.html`**（可通过 `npm run docs:api` 重新生成）可查阅全量类、接口、枚举与方法级详细参数签名。
