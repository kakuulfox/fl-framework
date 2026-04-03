# 自动化验证入口规划

> 更新时间：2026-03-31
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目标任务：`TODO-G2`

## 1. 文档目的

这份文档用于明确：
- 哪些问题应该补进 `tests/regression`
- 哪些问题应该留在项目级手工或半自动验证
- 什么时候需要新增构建检查，而不是新增运行时回归

## 2. 当前验证入口

### 2.1 已有自动化入口
当前仓库已经稳定使用的自动化入口包括：
- `npm run test:regression`
- `npm run build-script:cocos`

### 2.2 当前自动化已经覆盖的内容
自动化当前已经较好覆盖：
- 核心状态机与模块行为
- 资源 ownership、bundle policy、diagnostics snapshot
- 网络状态机、RPC、timeout、heartbeat、reconnect
- 适配器导出面基础断言
- JSDoc 检查
- adapter export 检查
- 乱码检查
- `docs/api` 生成链路

### 2.3 当前自动化不适合直接覆盖的内容
以下内容仍更适合保留为项目级验证：
- 真实项目中的高频 UI / Entity 压测
- 宿主桥接后的真实资源释放时序
- 引擎编辑器或运行平台相关行为
- 项目自己的 socket、Addressables、ResourceLoader 等桥接细节

## 3. 归类原则

### 3.1 应补自动化回归的情况
满足以下任一条件时，优先补 `tests/regression/index.ts`：
- 问题可在纯框架层最小复现场景稳定复现
- 问题属于核心状态机、资源治理、导出契约、协议语义错误
- 修复后存在明显回归风险
- 不依赖真实项目资源或引擎宿主细节也能验证

### 3.2 应补构建检查的情况
满足以下任一条件时，优先补构建或脚本检查：
- 导出面变化
- JSDoc 完整性变化
- 乱码风险
- 文档生成链路变化
- 发布 profile 变化

### 3.3 应保留项目验证的情况
满足以下任一条件时，优先放入 baseline / report / backlog，而不是直接写回归：
- 问题依赖真实项目资源规模或运行时环境
- 问题依赖宿主 bridge / resolver / socket lifecycle
- 问题只在 Cocos / Unity / Godot 项目内特定集成方式下出现
- 构造自动化环境成本远大于收益

## 4. 推荐决策流程

遇到一个新问题时，按以下顺序判断：
1. 是否能脱离真实项目资源和宿主环境稳定复现
2. 是否属于框架公开契约或核心状态机问题
3. 是否更适合做导出 / JSDoc / 构建检查
4. 如果都不是，再进入项目验证与 backlog

## 5. 当前推荐分层

### 5.1 应继续放入 `tests/regression`
- 核心资源 record / scope / lease / bundle policy 行为
- 公开适配器入口是否存在
- 网络协议语义和状态机
- diagnostics snapshot、graph、record info 这类纯框架可观测能力
- 修复后的纯逻辑 bug

### 5.2 应继续依赖 `build-script:cocos`
- JSDoc 完整性
- adapter export 完整性
- 乱码检查
- 构建 profile 输出
- `docs/api` 生成

### 5.3 应继续留在项目验证链路
- Cocos 长时运行压测
- Unity / Godot 真实桥接样本验证
- 项目侧 bundle、Addressables、ResourceLoader 的真实落地策略
- 宿主平台下的真实网络桥接行为

## 6. 与 backlog 的关系

如果一个问题暂时无法自动化，但判断为重要，应：
1. 先进入验证报告
2. 再进入 `framework-gap-backlog`
3. 等到具备最小复现条件后，再决定是否补自动化

不要因为当前无法自动化，就让问题只停留在聊天记录里。

## 7. 后续新增自动化的建议门槛

新增自动化用例前，建议至少满足以下两条：
- 能带来明确回归保护价值
- 不会把测试环境复杂度拉高到难以维护

新增自动化检查脚本前，建议至少满足以下两条：
- 可以稳定在本仓库内执行
- 能对发布产物质量形成明确保护

## 8. 结论

自动化不是越多越好，而是要放在最容易回归、最容易稳定复现、最能保护公开契约的地方。真实项目验证、缺口台账和自动化回归三者应当分工明确、互相补位。
