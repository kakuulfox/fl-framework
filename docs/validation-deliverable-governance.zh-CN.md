# 验证交付物与版本化规则

> 更新时间：2026-04-03
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目标任务：`TODO-G1`、`TODO-G2`

## 1. 文档目的

这份文档用于规范后续验证资产如何命名、如何归档、如何关联，避免出现：
- 每轮验证都有文档，但命名和结构都不一致
- 问题在报告里、台账里、handoff 里重复出现却互相断链
- 新接手者不知道应该先看哪一份结果文档

## 2. 当前交付物分类

当前已经形成的主要交付物分为四类：

### 2.1 基线类
用于定义“要怎么做验证”。

当前代表文档：
- `docs/cocos-runtime-validation-baseline.zh-CN.md`
- `docs/unity-runtime-validation-baseline.zh-CN.md`
- `docs/godot-runtime-validation-baseline.zh-CN.md`
- `docs/runtime-diagnostics-playbook.zh-CN.md`
- `docs/adapter-minimum-viable-standard.zh-CN.md`

### 2.2 模板类
用于定义“每次验证怎么记”。

当前代表文档：
- `docs/cocos-runtime-validation-report-template.zh-CN.md`
- `docs/unity-runtime-validation-report-template.zh-CN.md`
- `docs/godot-runtime-validation-report-template.zh-CN.md`

### 2.3 台账类
用于定义“问题怎么沉淀和回流”。

当前代表文档：
- `docs/framework-gap-backlog.zh-CN.md`

### 2.4 总览类
用于定义“当前仓库状态和推荐阅读顺序”。

当前代表文档：
- `docs/framework-handoff.zh-CN.md`
- `docs/project-usage-guide.zh-CN.md`
- `docs/adapter-capability-matrix.zh-CN.md`

## 3. 推荐命名规则

### 3.1 固定规则
- 中文文档统一使用 `*.zh-CN.md`
- 文档名使用小写英文 kebab-case
- 名称优先表达用途，而不是只表达模块名

### 3.2 推荐命名模式

基线类：
- `<domain>-baseline.zh-CN.md`
- `<domain>-playbook.zh-CN.md`
- `<domain>-standard.zh-CN.md`

模板类：
- `<domain>-report-template.zh-CN.md`
- `<domain>-checklist.zh-CN.md`

结果类：
- `<domain>-report-YYYY-MM-DD.zh-CN.md`
- `<domain>-summary-YYYY-MM-DD.zh-CN.md`

台账类：
- `<domain>-backlog.zh-CN.md`
- `<domain>-tracking.zh-CN.md`

## 4. 推荐归档规则

### 4.1 常驻文档
以下文档应保持“固定路径 + 持续更新”：
- handoff
- usage guide
- capability matrix
- playbook
- baseline
- backlog
- minimum viable standard

### 4.2 轮次结果文档
每轮真实项目验证结果建议单独落新文件，不覆盖旧结果。

推荐示例：
- `docs/cocos-runtime-validation-report-2026-04-01.zh-CN.md`
- `docs/unity-runtime-validation-report-2026-04-05.zh-CN.md`
- `docs/godot-runtime-validation-report-2026-04-07.zh-CN.md`

这样做的原因：
- 保留时间线
- 方便版本对比
- 方便 AI 或维护者回看历史结论

## 5. 关联规则

每份新文档至少应满足以下关联要求：
- 报告类文档应引用对应 baseline / playbook
- 报告类文档如发现问题，应引用 backlog
- handoff 应始终挂当前最重要的常驻文档
- capability matrix 与 minimum viable standard 应双向可追溯
- 如果一个问题已进入 backlog，报告中不要只写“见聊天记录”

## 6. 更新规则

### 6.1 什么时候更新 handoff
满足以下条件之一时应更新 `framework-handoff.zh-CN.md`：
- 新增常驻治理文档
- 当前维护重点发生变化
- 某条主链路状态发生实质变化

### 6.2 什么时候更新 usage guide
满足以下条件之一时应更新 `project-usage-guide.zh-CN.md`：
- 项目侧接入方式变化
- 公开导出面变化
- 推荐排障顺序变化

### 6.3 什么时候更新 backlog
满足以下条件之一时应更新 `framework-gap-backlog.zh-CN.md`：
- 新验证报告发现稳定问题
- 旧问题结论发生变化
- 某问题已关闭或已转入新 spec / plan

### 6.4 什么时候创建新的 spec / plan
满足以下条件之一时，不应只更新 backlog，而应创建新的独立 `spec / plan`：
- 需要修改公开 API、公开导出面、协议契约、配置模型或生命周期约束
- 需要跨多个模块协同实现，且已经超出单条缺口记录可承载的范围
- 需要新增自动化回归、构建校验、引擎适配标准或长期治理规则
- 当前问题无法继续挂在已完成旧计划下，否则会让计划状态表达失真

如果不满足以上条件，且问题仍能在现有计划边界内解释清楚，则优先更新 backlog，不新开计划。

## 7. 最小交付要求

每完成一轮真实项目验证，最少应新增或更新：
1. 一份验证报告
2. 一份缺口台账更新
3. 如结论改变明显，再更新 handoff

如果只是补单个小问题而没有形成完整验证轮次，则至少要更新：
- 对应 backlog 状态
- 如有必要，更新 playbook 或 usage guide

## 8. 结论

后续工作不缺文档，而是要把文档生产变成固定流程。只要按这份规则执行，验证结果、问题回流和后续 spec / plan 就能持续闭环。
