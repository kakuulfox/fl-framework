# 框架本体优化方向审计

> 日期：2026-04-21
> 范围：`src`、`adapter`、`tests/regression`、`scripts`、`docs`
> 目标：找出框架本体后续最值得投入的优化方向，并区分立即门禁、近期重构和长期演进。

## 1. 总体结论

当前框架本体主链路健康：adapter 导出、回归测试、Cocos 模板接入门禁和五个 release profile 构建均已通过。现阶段更大的价值不在“继续堆新模块”，而在以下四类收敛：

- 把测试和构建门禁从“能跑”升级为“可维护、可定位、可度量”。
- 把大模块拆成内部服务，降低后续 UI、资源、网络继续演进的风险。
- 把默认入口、可选扩展、公开导出面继续治理成更清晰的商业框架契约。
- 把 Unity / Godot / Cocos 业务项目级验证补成真实运行证据。

## 2. 本轮证据

### 2.1 验证命令

| 命令 | 结果 | 说明 |
| --- | --- | --- |
| `npm run check:adapter` | 通过 | adapter index 导出目标存在。 |
| `npm run test:regression` | 通过 | 回归用例约 218 个；日志中的异常栈来自负向用例。 |
| `npm run check:cocos-template` | 通过 | Cocos 启动模板与发布产物、import-map、启动入口、UI 配置闭环。 |
| `npm run build-script:release` | 通过 | `core / unity / godot / all / cocos` 五个 profile 均构建通过，根 `dist` 恢复到 Cocos。 |
| `npm pack --dry-run --json` | 通过 | 发布包 5 个文件，压缩约 390KB，解压约 2MB。 |

### 2.2 代码规模信号

| 范围 | 指标 |
| --- | --- |
| `src + adapter + tests/regression` | 338 个 TypeScript 文件，约 41374 行。 |
| `src + adapter` | 约 33176 行。 |
| `tests/regression/index.ts` | 8198 行，约 218 个用例信号。 |
| 源码 TODO/FIXME/HACK | 仅 1 处，位于 `src/base/fl-framework-launch.ts` 的日志关闭流程备注。 |

### 2.3 大文件热点

| 文件 | 行数 | 判断 |
| --- | ---: | --- |
| `src/ui/ui-module.ts` | 1301 | UI 生命周期、分组、回收、策略合并持续增多，建议拆内部服务。 |
| `src/asset/fl-asset-module.ts` | 1278 | 资源记录、scope、bundle policy、诊断历史集中在单类，建议拆治理器。 |
| `src/base/fl-async-task-queue/fl-async-task-queue.ts` | 1214 | 异步队列能力完整，但调度、进度、嵌套队列和对象池边界较宽。 |
| `src/mvvm/mvvm.ts` | 901 | MVVM 与内置 MobX 绑定较深，影响默认 bundle 体积治理。 |
| `src/network/impl/net-channel-base.ts` | 835 | 网络通道主干稳定，后续可拆状态机/重连/RPC pending 管理。 |
| `adapter/cocos/asset/cocos-asset-helper.ts` | 782 | Cocos 资源 helper 业务价值高，也最容易随项目需求继续增长。 |

### 2.4 发布 profile 体积

| profile | runtime | min | types |
| --- | ---: | ---: | ---: |
| core | 1026254 B | 385386 B | 469764 B |
| unity | 1061021 B | 402926 B | 501438 B |
| godot | 1063179 B | 402903 B | 503679 B |
| all | 1164828 B | 447698 B | 535754 B |
| cocos | 1105454 B | 417731 B | 469671 B |

`core` 和 `cocos` runtime 中均能检出 `protobufjs` 与 MobX 相关代码。这说明当前默认导出面是“全功能框架包”，不是最小运行时包。

## 3. P1 优先优化方向

### P1-1：拆分回归测试单文件

**现状**

`tests/regression/index.ts` 已达到 8198 行，覆盖面很好，但定位和增量维护成本开始变高。

**建议**

- 拆为 `tests/regression/<module>/*.ts`，例如 `network`、`asset`、`ui`、`adapter-cocos`、`adapter-unity-godot`。
- 保留 `runAllRegressionTests()` 作为统一入口，避免破坏现有 `npm run test:regression`。
- 抽公共测试 shim、fake backend、fake asset helper，减少跨用例复制。

**收益**

- 新增模块测试更容易落位。
- 用例失败时更容易定位。
- 后续可以支持 `npm run test:regression -- network` 这类局部执行。

**风险**

- 迁移时容易漏导出测试项，需要保持旧入口和总用例数校验。

**建议落地方式**

新开 `regression-test-suite-split` change，仅调整测试组织，不改运行时代码。

### P1-2：建立公开 API 快照门禁

**现状**

已有 `check:adapter`，但它只检查 adapter index 中 `export * from` 的目标文件是否存在；它不能发现“意外新增导出”“声明文件漂移”“默认入口语义变化”。

**建议**

- 基于 `dist/profiles/*/fl-framework.d.ts` 生成 API 快照。
- 对 `core / cocos / unity / godot / all` 分 profile 建立导出摘要。
- CI 或本地门禁中比较当前声明与基线，发生公开导出变化时要求更新说明文档。

**收益**

- 公开契约变化可审计。
- 能保护单入口策略。
- 避免内部 helper 误变成长期 API。

**风险**

- 初期快照会比较大，需要只抽取 export surface，而不是全文 diff。

**建议落地方式**

新开 `public-api-snapshot-gate` change，新增脚本和基线文档。

### P1-3：把 release profile 构建纳入标准验收口径

**现状**

`npm run build-script:release` 已能构建五个 profile，并生成 `dist/profiles/manifest.json`。但平时更常跑的是 Cocos 单 profile。

**建议**

- 在维护文档中把 `build-script:release` 定义为发版前门禁。
- 给 `dist/profiles/manifest.json` 增加体积预算说明，例如 runtime/min/types 最大增幅阈值。
- 保留 `check:cocos-template` 作为 release 后的 Cocos 示例引用一致性检查。

**收益**

- 防止 Unity / Godot profile 被 Cocos 主线改动间接破坏。
- 能及时发现 bundle 体积异常增长。

**风险**

- 全量 release 构建耗时更长，不适合每个小改动都强制执行。

**建议落地方式**

新开 `release-profile-size-budget` change，先做文档和轻量脚本，不急着上 CI 阻断。

## 4. P2 优先优化方向

### P2-1：拆分 UI 模块内部职责

**现状**

`UIModule` 承载打开/关闭、分组查找、加载中状态、防重复、回收、策略合并、freeze/modal 协调等多种职责。

**建议**

将外部 API 保持不变，内部拆成：

- `UIOpenCoordinator`
- `UICloseCoordinator`
- `UIRecycleCoordinator`
- `UIRuntimePolicyResolver`
- `UILoadingRegistry`

**收益**

- 后续继续增强商业 UI 分层、Popup/Overlay/Toast 语义时更稳。
- 单元测试可以从大而全场景转为更小颗粒。

**风险**

- UI 是 Cocos 示例直接使用的核心模块，必须先固定行为快照和回归。

**建议落地方式**

先做无行为变化重构；每拆一个内部服务都要求回归测试不减少。

### P2-2：拆分 Asset 模块治理器

**现状**

`FLAssetModule` 同时承担 asset record、bundle record、scope、lease、idle sweep、diagnostics history 和 backend release 调用。

**建议**

内部拆成：

- `AssetRecordStore`
- `BundlePolicyStore`
- `AssetScopeRegistry`
- `AssetDiagnosticsCollector`
- `AssetReleaseScheduler`

**收益**

- 资源释放和诊断能力会继续增长，先拆内部边界能降低后续真实项目接入成本。
- 更容易针对长会话、资源泄露、bundle 保留做精准测试。

**风险**

- 当前资源模块测试覆盖较多，但真实 Cocos 业务项目长链路证据仍缺；拆分前要补验证样本。

**建议落地方式**

先围绕诊断 collector 拆最小切片，再逐步拆 scope/release。

### P2-3：可选扩展从默认包体中解耦

**现状**

`core` profile runtime 中仍包含 `protobufjs` 与 MobX 相关代码。当前发布包是完整框架包，这对商业接入方便，但对只用部分能力的项目不是最轻。

**建议**

- 评估 `protobuf` helper 是否能成为可选 profile 或独立扩展入口。
- 评估 `mvvm` 是否能拆成可选 profile，或至少把 MobX vendor 的边界说明清楚。
- 保持默认 `cocos` 包兼容，不在短期内破坏现有导入方式。

**收益**

- 降低最小运行时体积。
- 对小游戏、Web 端和轻量项目更友好。

**风险**

- 会影响公开导出面和项目导入心智，必须先有 API 快照门禁。

**建议落地方式**

在 API 快照门禁之后再开 `optional-extensions-profile` 设计 change。

### P2-4：发布依赖元数据治理

**现状**

`package.json` 中 `@types/node` 同时出现在 `dependencies` 和 `devDependencies`，`typescript`、`ts-node` 也在 `dependencies` 中。运行时真正明显需要的是 `tslib`、`protobufjs`，以及当前 `mvvm-data-base.ts` 使用的 `lodash/filter`。

**建议**

- 审计 `dist/fl-framework.mjs` 的真实 runtime import/require。
- 将纯构建/测试依赖移入 `devDependencies`。
- 保持 `protobufjs`、`lodash`、`tslib` 的 runtime 归属，除非后续完成可选扩展拆分。

**收益**

- 降低项目侧安装噪音。
- 发布包依赖语义更商业化。

**风险**

- 不能只看源码，要验证打包产物和消费者安装场景。

**建议落地方式**

新开 `package-runtime-dependency-audit` change，用 `npm pack` + 临时消费工程验证。

### P2-5：默认根入口的长期中性化方案

**现状**

`src/fl-framework.ts` 仍默认导出 Cocos profile。这是兼容策略，不是 bug，但它让“跨引擎框架”的心智略偏 Cocos。

**建议**

- 短期继续保留 Cocos 默认入口。
- 文档中明确“默认入口是发包 profile 的兼容结果，不代表框架核心只服务 Cocos”。
- 长期评估是否引入更中性的发布入口或 npm export 条件。

**收益**

- 更符合跨引擎商业框架定位。

**风险**

- 入口变化属于破坏性契约风险，不能在没有迁移策略时动。

**建议落地方式**

先作为 ADR/设计文档，不直接改代码。

## 5. P3 长期优化方向

### P3-1：真实项目验证继续补齐

来自 `framework-gap-backlog` 的当前基线仍成立：

- Unity 缺完整运行态验证证据。
- Godot 缺真实项目资源生命周期验证样本。
- Cocos 已完成示例工程验证，但仍缺业务项目级运行证据。

这类不是代码质量问题，但它决定框架是否真的能进入商业项目。

### P3-2：文档层路径认知继续收敛

OSpec 的模块知识文档位于 `src/modules/<module>/SKILL.md`，真实源码位于 `src/<module>`。需要持续避免新维护者误会 `src/modules` 是源码目录。

本轮建议先更新 `src/SKILL.md`，明确“知识文档目录”和“真实源码目录”的区别。

### P3-3：框架关闭与日志生命周期

源码中唯一 TODO 位于 `FLFrameworkLaunch.shutdown()`，内容是后续如需统一注销日志系统，可补充关闭流程。当前不是 bug，但如果后续引入远程日志、文件日志或宿主日志 bridge，这里需要升级为生命周期 hook。

### P3-4：Typedoc profile 化

当前 `typedoc.json` 默认 entry 是 `src/fl-framework.ts`，构建脚本会按 profile 覆盖 entryPoints。若后续需要给 Unity/Godot 项目组单独交付 API 文档，可以增加 `docs:api:unity`、`docs:api:godot` 或 profile 参数文档。

## 6. 建议后续 change 顺序

1. `public-api-snapshot-gate`
2. `regression-test-suite-split`
3. `release-profile-size-budget`
4. `package-runtime-dependency-audit`
5. `ui-module-internal-coordinators`
6. `asset-module-internal-governance-split`
7. `optional-extensions-profile`
8. `default-entry-neutrality-adr`

## 7. 本轮不建议立即做的事

- 不建议马上把默认入口从 Cocos 改掉。
- 不建议马上移除 `task` 宽边界导出。
- 不建议马上删除 localization 旧拼写兼容层。
- 不建议在没有 API 快照门禁前拆可选扩展 profile。
- 不建议在没有真实项目样本前大改 asset release 或 adapter 行为。
