# FL-Framework 架构总览与接手文档
> 更新时间：2026-04-14
> 适用场景：给新的 AI、新电脑或新的维护同学快速接手 `fl-framework`

## 1. 文档目的
这份文档用于快速说明当前仓库的：
- 架构分层
- 单入口导出策略
- 构建方式
- 适配器状态
- 网络层现状
- 后续优化方向

建议搭配阅读：
- [project-ai-handoff-entry.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-ai-handoff-entry.zh-CN.md)
- [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
- [framework-maintenance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-maintenance.zh-CN.md)
- [cocos-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-baseline.zh-CN.md)
- [cocos-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-runtime-validation-report-template.zh-CN.md)
- [cocos-example-runtime-validation-report-2026-04-14.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-example-runtime-validation-report-2026-04-14.zh-CN.md)
- [unity-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-baseline.zh-CN.md)
- [unity-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-report-template.zh-CN.md)
- [unity-runtime-validation-readiness-report-2026-04-02.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-runtime-validation-readiness-report-2026-04-02.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
- [godot-runtime-validation-readiness-report-2026-04-02.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-readiness-report-2026-04-02.zh-CN.md)
- [adapter-real-project-validation-follow-up-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-spec.zh-CN.md)
- [adapter-real-project-validation-follow-up-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
- [adapter-real-project-validation-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-checklist.zh-CN.md)
- [runtime-validation-blocker-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-blocker-template.zh-CN.md)
- [runtime-diagnostics-playbook.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-diagnostics-playbook.zh-CN.md)
- [asset-diagnostics-retention-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-diagnostics-retention-spec.zh-CN.md)
- [asset-diagnostics-retention-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-diagnostics-retention-plan.zh-CN.md)
- [spec-plan-alignment-review.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/spec-plan-alignment-review.zh-CN.md)
- [adapter-capability-matrix.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-capability-matrix.zh-CN.md)
- [adapter-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-public-export-surface.zh-CN.md)
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)
- [adapter-minimum-viable-standard.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-minimum-viable-standard.zh-CN.md)
- [validation-deliverable-governance.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/validation-deliverable-governance.zh-CN.md)
- [automation-validation-strategy.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/automation-validation-strategy.zh-CN.md)
- [network-rpc-sequence-and-proto-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-spec.zh-CN.md)
- [network-rpc-sequence-and-proto-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-sequence-and-proto-plan.zh-CN.md)
- [project-proto-bridge-minimum-checklist.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-proto-bridge-minimum-checklist.zh-CN.md)
- [network-rpc-regression-matrix-and-test-report.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-rpc-regression-matrix-and-test-report.zh-CN.md)
- [network-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-public-export-surface.zh-CN.md)
- [network-project-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/network-project-validation-baseline.zh-CN.md)

如果在新对话中交给另一个 AI，建议先发这句：

```txt
请先完整阅读 docs/project-ai-handoff-entry.zh-CN.md 和 docs/framework-handoff.zh-CN.md，再继续优化 fl-framework。
```

## 2. 一句话定位
`fl-framework` 是一个与具体引擎解耦的 TypeScript 游戏框架核心层，面向最终项目发布时坚持：

```ts
import { xxx } from "fl-framework";
```

最终发布给项目组的是：
- 运行时产物
- `.d.ts`
- API 文档

不是源码目录。

## 3. 当前架构分层
### 3.1 核心基础层
目录：`src/base`、`src/util`

职责：
- 框架启动与模块管理
- 异步任务链
- 事件
- 引用池
- 单例
- 常用数据结构
- 日志

### 3.2 业务模块层
目录：`src/asset`、`src/ui`、`src/entity`、`src/network`、`src/http`、`src/fsm`、`src/procedure`、`src/task`、`src/localization`、`src/object-pool`、`src/mvvm`、`src/event`

职责：
- 提供项目侧可直接使用的通用能力
- 核心逻辑不直接依赖具体引擎
- 将引擎差异下沉到 helper / adapter
- `task` 当前仍保留宽边界导出；基础任务设施已新增 `taskInfra` 作为更清晰的公开别名

### 3.3 适配器层
目录：`adapter/common`、`adapter/cocos`、`adapter/unity`、`adapter/godot`

职责：
- 对接宿主引擎
- 抹平资源、UI、实体、网络等差异
- 尽量把项目侧使用面保持一致

### 3.4 发布入口层
目录：`src/entries`

当前入口：
- `src/fl-framework-core.ts`：核心公开导出
- `src/entries/fl-framework.core.ts`
- `src/entries/fl-framework.cocos.ts`
- `src/entries/fl-framework.unity.ts`
- `src/entries/fl-framework.godot.ts`
- `src/entries/fl-framework.all.ts`
- `src/fl-framework.ts`：当前默认指向 cocos 入口

补充说明：
- 默认入口继续指向 Cocos profile 是兼容策略，不代表项目侧应依赖 `src/entries/*`
- `profile` 是构建产物治理概念，项目侧源码导入方式仍应保持 `import { xxx } from "fl-framework"`

## 4. 为什么坚持单入口导出
这是当前仓库最重要的设计约束之一。

原因：
- 项目组不会依赖源码目录
- 项目组只会写 `import { xxx } from "fl-framework"`
- `.d.ts` 必须稳定
- 公开 API 需要集中治理

当前结论：
- 对外发布层面，单入口策略已经成立
- 仓库内部仍有部分适配器依赖相对路径，这是内部实现问题，不是对外契约问题
- 哪些导出属于稳定公开面，现已单独沉淀到 [adapter-public-export-surface.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-public-export-surface.zh-CN.md)

## 5. 当前适配器状态
### 5.1 Cocos
当前最完整，已作为主验证链路。

已覆盖：
- bootstrap
- asset
- ui
- entity
- network(JSON)

资源释放链路当前也已经进入可用状态，包含：
- `FLAssetModule` 的 scope / lease / bundle record / runtime asset ownership
- Cocos `addRef/decRef` 释放后端
- UI / Entity 的 instance-scope 与 session-scope 生命周期
- 节点动态资源绑定与自动释放
- remote `ImageAsset -> SpriteFrame` 派生资源 ownership
- idle sweep
- `CocosAssetScopeComponent` 旧项目迁移兼容层
- `getScopeInfo / dumpAssetGraph / dumpBundleGraph / dumpDiagnosticsSnapshot` 调试接口

补充现状（2026-04-14）：
- 已基于 `examples/cocos/cocos-start-template` 形成首份示例工程运行验证报告：`docs/cocos-example-runtime-validation-report-2026-04-14.zh-CN.md`
- 当前已确认的成立范围包括：
  - Cocos profile 构建链路可通过
  - 示例工程本地包同步链路可通过
  - `uiCamera` 能力已进入构建产物与示例工程消费包
  - 示例入口已接到 `driver + bootstrap + 分层 UI + 快捷键关闭`
- 当前仍不能把这件事写成“Cocos 业务项目级验证完成”
- 更准确的现状是：“Cocos 示例工程验证已收口，业务项目级验证仍待继续”

### 5.2 Unity / Godot
当前已具备完整适配器骨架、bootstrap 入口、driver 生命周期封装，以及基础网络/资源桥，但工程级验证深度仍弱于 Cocos。

结论：
- 继续以 Cocos 链路为主验证
- Unity / Godot 跟随公共收敛逐步补齐
- Unity / Godot 的旧 readiness 阶段已经完成，当前维护重点不再是“证明仓库内是否有结构”，而是“完成真实项目验证闭环”

补充现状（2026-03-31）：
- 已新增适配器能力矩阵文档：`docs/adapter-capability-matrix.zh-CN.md`
- 已新增 Cocos 业务项目级验证基线：`docs/cocos-runtime-validation-baseline.zh-CN.md`
- 已新增运行时诊断与排障闭环：`docs/runtime-diagnostics-playbook.zh-CN.md`
- 已新增适配器公开导出面约束：`docs/adapter-public-export-surface.zh-CN.md`
- 已新增框架验证缺口台账：`docs/framework-gap-backlog.zh-CN.md`
- 已新增 Unity 真实项目验证基线与报告模板：`docs/unity-runtime-validation-baseline.zh-CN.md`、`docs/unity-runtime-validation-report-template.zh-CN.md`
- 已新增适配器最小可用收口标准：`docs/adapter-minimum-viable-standard.zh-CN.md`
- 已新增验证交付物与版本化规则：`docs/validation-deliverable-governance.zh-CN.md`
- 已新增自动化验证入口规划：`docs/automation-validation-strategy.zh-CN.md`
- Unity 已新增 `UnityAssetReleaseBackend`
- Godot 已新增 `GodotAssetReleaseBackend`
- `bindUnityFrameworkAdapters / bindGodotFrameworkAdapters` 已支持安装资源释放后端
- 已新增 `bootstrapUnityFramework / bootstrapGodotFramework`
- 已新增 `UnityFrameworkDriver / GodotFrameworkDriver`
- 这意味着 Unity / Godot 现在不再只有“加载桥接”，也已经具备 ownership -> 宿主 release 的标准注入点

补充现状（2026-04-03）：
- 已新增 Unity / Godot 真实项目验证 follow-up spec：`docs/adapter-real-project-validation-follow-up-spec.zh-CN.md`
- 已新增对应实施计划：`docs/adapter-real-project-validation-follow-up-plan.zh-CN.md`
- 已新增统一执行清单：`docs/adapter-real-project-validation-checklist.zh-CN.md`
- 已新增阻塞记录模板：`docs/runtime-validation-blocker-template.zh-CN.md`
- 已确认 Unity `puerts` 官方示例工程 `projects/1_Start_Template` 可以作为 Unity 首轮验证底座
- 已新增 Unity 接入准备方案：`docs/unity-puerts-demo-integration-plan.zh-CN.md`
- 已新增首份 Unity 示例验证报告：`docs/unity-runtime-validation-report-2026-04-08.zh-CN.md`
- 已新增首份 Cocos 示例验证报告：`docs/cocos-example-runtime-validation-report-2026-04-14.zh-CN.md`
- Unity 示例工程已切到 `UnityFrameworkDriver + bootstrapUnityFramework` 的新接入方式
- 新计划中 `TODO-S1 / TODO-G1 / TODO-G2` 已完成
- 当前真正未闭环的事项只剩：
  - `TODO-S2`：首份 Unity 真实项目验证报告
  - `TODO-S3`：首份 Godot 真实项目验证报告
- 当前状态修正为：
  - Cocos 侧已经不再是“只有验证基线，没有实例化结果”，而是“已有示例工程验证报告，业务项目级验证待补”
  - Unity 侧已经不再是“完全没有项目输入”，而是“已有可执行验证底座，并已完成首轮最小接入收敛”
  - 当前还不能直接宣称 Unity 运行态已完全验证；现阶段更准确的结论是“仓库侧自动化链路通过，Unity Editor 场景运行证据待补”
  - Godot 侧仍缺少真实项目输入
  - 因此当前主要阻塞已收敛为“Cocos 需要业务项目级验证、Unity 需要继续做真实运行验证、Godot 仍需项目输入”

## 6. 网络层现状
当前网络层已经具备：
- 通道生命周期管理
- 连接状态机
- `Notify / Request / Response / Push` 四类消息语义
- RPC 超时
- 心跳超时
- 关闭时释放 pending RPC
- 手动关闭与远端关闭的语义区分
- 模块层可选自动重连策略
- JSON 与 protobuf 两条兼容路径

当前结论：
- 网络核心层已经不是“只有基础收发”的状态
- 真正还要继续推进的是项目协议接入与宿主 socket 桥接验证

补充现状（2026-04-01）：
- 已新增 RPC 流水号与 proto 接入规范：`docs/network-rpc-sequence-and-proto-spec.zh-CN.md`
- 已新增对应实施计划：`docs/network-rpc-sequence-and-proto-plan.zh-CN.md`
- 已新增项目侧 proto bridge 最小接入清单：`docs/project-proto-bridge-minimum-checklist.zh-CN.md`
- 已新增网络 RPC 回归矩阵与测试报告：`docs/network-rpc-regression-matrix-and-test-report.zh-CN.md`
- 已新增网络公开导出面约束：`docs/network-public-export-surface.zh-CN.md`
- 已新增项目首接网络验证基线：`docs/network-project-validation-baseline.zh-CN.md`
- 当前网络层内部已经统一以 `sequence` 为 RPC 主语义，并保留 `rpcCallId` 兼容旧协议
- 当前 protobuf helper 已兼容 Cocos 项目常见的 `MessageEnum + CMD_XXX_RQ/RS/PUSH` 命名规则

## 7. 当前最值得继续做的方向
当前最值得继续推进的不是“再加更多模块”，而是：
1. 业务项目级验证
2. 适配器能力收敛
3. 公开导出面治理
4. 诊断与排障闭环固化

补充说明（2026-04-03）：
- 如果只是验证治理与文档收口，优先沿 `adapter-real-project-validation-follow-up-plan` 继续推进
- 如果真实项目验证中发现需要改公开 API、改契约、改模块边界或新增治理规则，不要塞回旧计划，直接新开 `spec / plan`

## 8. 接手建议
如果下一个维护者继续推进，推荐顺序是：
1. 先看 [runtime-validation-and-adapter-convergence-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md)
2. 再看 [runtime-validation-and-adapter-convergence-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md)
3. 再看 [adapter-real-project-validation-follow-up-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-spec.zh-CN.md) 和 [adapter-real-project-validation-follow-up-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
4. 然后按这个顺序继续：
   - 如果要继续推进 Cocos，先读 [cocos-example-runtime-validation-report-2026-04-14.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/cocos-example-runtime-validation-report-2026-04-14.zh-CN.md)，再进入业务项目级验证
   - 如果没有 Unity / Godot 项目路径，先使用 [runtime-validation-blocker-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-blocker-template.zh-CN.md) 记录阻塞
   - 如果有 Unity 项目路径，先看 [unity-puerts-demo-integration-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/unity-puerts-demo-integration-plan.zh-CN.md)，在现有 `driver + bootstrap` 接入骨架上继续完成真实验证，再执行 `TODO-S2`
   - 如果有 Godot 项目路径，执行 `TODO-S3`
   - 每轮验证结束后同步更新 `framework-gap-backlog` 与本 handoff

## 9. 当前一句话结论
旧计划已经闭环，新的 follow-up 治理也已收口；当前 Cocos 已完成示例工程验证闭环，Unity 已完成示例工程接入收敛，下一步重点是把 Cocos 推进到业务项目级验证，并把 Unity 继续推进到真实项目验证，Godot 侧仍等待真实项目输入。
