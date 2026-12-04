# FL-Framework 代码审阅报告

> 审阅日期：2026-04-07
> 审阅范围：
> - `src/fl-framework.ts`
> - `src/fl-framework-core.ts`
> - `src/task/index.ts`
> - `src/localization/index.ts`
> - `adapter/cocos/bootstrap/cocos-framework-bootstrap.ts`
> - `adapter/cocos/index.ts`
> - `adapter/unity/index.ts`
> - `adapter/godot/index.ts`

## 审阅总结

本轮未发现阻塞构建或会直接导致主链路不可用的 P0 问题。当前框架的核心分层方向是成立的，文档体系也已经基本搭起来了；但从长期演进和多引擎统一导出治理来看，仍有几处需要持续收敛的结构点，主要集中在默认入口语义、公开命名空间边界以及适配层对核心内部状态的感知方式。

## P0 - 必须修复

- 本轮未发现 P0 阻塞问题。

## P1 - 建议修复

### [P1-1] 默认根入口仍直接绑定 Cocos 语义
- **类型**：架构问题
- **位置**：`src/fl-framework.ts:9`
- **描述**：根入口当前直接 `export * from "./entries/fl-framework.cocos"`，默认导出面天然偏向 Cocos。
- **影响**：虽然这符合当前兼容现实，但会持续弱化“引擎无关核心 + profile 入口”这一设计心智；后续若要把默认入口切到 profile 驱动或更中性的 facade，迁移成本会继续累积。
- **建议**：短期保留现状，但在发布与接入文档中明确“默认入口 = Cocos profile”；中期考虑把默认入口策略收敛为可配置 build profile，而不是源码层固定绑定。

### [P1-2] `task` 命名空间同时暴露业务模块与底层异步设施
- **类型**：架构问题
- **位置**：`src/task/index.ts:9`
- **描述**：`task` 入口既导出 `task-module` 这类业务语义模块，又直接导出 `FLAsyncTaskQueue`、`TaskPool`、`ITaskAgent` 等底层基础设施。
- **影响**：项目侧使用会很方便，但公开 API 的稳定边界会变宽，后续很难区分哪些是长期承诺的业务 API，哪些只是顺手复用的基础设施。
- **建议**：短期继续保留宽边界导出，但在 API 总览和模块文档中显式标注“task 为宽边界命名空间”；中期可考虑增加 `taskInfra` 或 `base.task` 一类别名分组，为后续治理预留收敛路径。

### [P1-3] Cocos bootstrap 通过私有字段探测资源模块状态
- **类型**：潜在 Bug / 架构问题
- **位置**：`adapter/cocos/bootstrap/cocos-framework-bootstrap.ts:94`
- **描述**：`bootstrapCocosFramework` 通过 `const rawAssetModule = assetModule as any` 和 `rawAssetModule._assetHelper` 判断是否已完成启动，这实际上依赖了 `FLAssetModule` 的私有内部结构。
- **影响**：一旦资源模块内部字段改名、重构或封装策略变化，bootstrap 层会在没有编译保护的情况下静默失效，导致重复启动判定不可靠。
- **建议**：在 `asset` 模块公开只读状态查询接口，例如 `hasAssetHelper()` 或统一 `isBootstrapped()`，让适配层改用正式接口判断，而不是读取私有字段。

## P2 - 可选优化

### [P2-1] `localization` 的旧拼写兼容导出需要持续显式标记
- **类型**：文档补充
- **位置**：`src/localization/index.ts:7`
- **描述**：当前仍保留 `i-locallization-module` 旧拼写兼容导出，这个设计本身合理，但如果没有文档明确说明，后续维护者容易误判为重复文件或拼写错误未清理。
- **建议**：在 `module-localization` 文档和公开 API 治理说明中继续保留“历史兼容层”标记，避免误删。

### [P2-2] 各适配器命名空间对象的聚合策略还不完全一致
- **类型**：风格一致性 / 导出治理
- **位置**：
  - `adapter/cocos/index.ts:16`
  - `adapter/unity/index.ts:15`
  - `adapter/godot/index.ts:17`
- **描述**：`cocosAdapter` 使用显式列举并额外暴露部分核心命名空间，`unityAdapter` / `godotAdapter` 则以批量展开 adapter 内部模块为主。
- **影响**：这不会立即导致功能错误，但会提升长期维护和文档说明成本，也会让“适配器命名空间到底承诺什么”变得不够直观。
- **建议**：后续为 `adapter namespace` 定一条统一规则，例如“只聚合宿主桥接能力，不混入核心层命名空间”，并在三个适配器中统一执行。

## 覆盖情况

- 代码主入口：已检查
- 核心公开导出面：已检查
- 任务模块导出边界：已检查
- 本地化兼容层：已检查
- Cocos 启动装配路径：已检查
- 适配器 index 导出风格：已检查
- 文档 API 目录完整性：已检查

## 残余风险

- 本轮属于静态审阅，没有结合真实 Unity / Godot 项目做全链路运行验证。
- 资源释放、RPC 和适配器桥接的最终稳定性，仍需要依赖真实宿主工程回归。
- 默认入口策略短期可接受，但如果后续继续扩多 profile，而不治理入口语义，认知成本会逐步上升。
