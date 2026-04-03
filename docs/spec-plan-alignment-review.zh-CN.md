# 当前 Spec/Plan 对齐审阅

> 审阅日期：2026-04-01
> 审阅范围：
> - `docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md`
> - `docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> - `docs/asset-diagnostics-retention-spec.zh-CN.md`
> - `docs/asset-diagnostics-retention-plan.zh-CN.md`
> - `docs/framework-runtime-review.zh-CN.md`
> - `docs/framework-gap-backlog.zh-CN.md`
> - `docs/godot-runtime-validation-baseline.zh-CN.md`
> - `docs/godot-runtime-validation-report-template.zh-CN.md`

## 1. 审阅结论

本轮 `1 / 2 / 3` 的结论如下：

- `1. 资源诊断记录保留策略`：已完成 `spec + plan`，且 `TODO-S1 / TODO-S2 / TODO-S3 / TODO-C1 / TODO-C2 / TODO-G1 / TODO-G2` 已全部落地。
- `2. Godot 真实项目验证基线 / 模板 / 缺口回流`：文档资产已落仓，且已与 handoff、usage guide、gap backlog 建立联动；但首份真实项目验证报告仍未产出。
- `3. 框架级 runtime review`：已完成一轮新的 review，并通过构建验证；当前没有发现新的 `P0` 阻塞问题。

总体判断：

- 当前没有发现“文档说已完成、仓库实际未落地”的错误承诺。
- 当前没有发现 `spec -> plan -> task` 明显偏离设计方向的问题。
- 当前仍有一类明确未完成项需要继续推进：
  - Godot 首份真实项目验证报告

## 2. 对齐结果明细

### 2.1 项 1：资源诊断记录保留策略

关联文档：
- [asset-diagnostics-retention-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-diagnostics-retention-spec.zh-CN.md)
- [asset-diagnostics-retention-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/asset-diagnostics-retention-plan.zh-CN.md)

当前状态：
- `spec` 已确认，边界清晰。
- `plan` 已确认，任务拆解完整。
- 当前仓库已完成 `asset-diagnostics-retention-plan` 全部任务。

TODO 完成度：

| TODO | 状态 | 说明 |
|------|------|------|
| `TODO-S1` | 已完成 | 已补运行时保留配置模型、历史态字段与默认快照配置输出 |
| `TODO-S2` | 已完成 | 已实现按保留窗口与最大历史数量裁剪 released history record 的机制 |
| `TODO-S3` | 已完成 | 已支持 `activeOnly / includeReleasedHistory / includeHistorySummary` 视图切换，并补历史摘要输出 |
| `TODO-C1` | 已完成 | 已开放诊断保留配置 API，并同步到 Cocos helper 与项目使用示例 |
| `TODO-C2` | 已完成 | 已补充当前态 / 历史态 / 裁剪态解释、默认快照语义与视图切换排障建议 |
| `TODO-G1` | 已完成 | 已补齐默认模式、裁剪模式、过滤模式与默认配置切换相关回归 |
| `TODO-G2` | 已完成 | 已形成独立测试报告并沉淀结论摘要 |

偏离检查：
- 无偏离。
- 当前实现没有偷改默认行为，也没有把这个议题混回已完成的 `asset-release` 计划。

未完成原因判断：
- 这是一个已完成实施与验证收口的新议题，不是漏做，也不是返工。

建议下一步：
- 当前该议题已完成，后续仅需在真实项目验证中继续观察是否出现新缺口。

### 2.2 项 2：真实项目验证与 Godot 收口

关联文档：
- [runtime-validation-and-adapter-convergence-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-spec.zh-CN.md)
- [runtime-validation-and-adapter-convergence-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md)
- [godot-runtime-validation-baseline.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-baseline.zh-CN.md)
- [godot-runtime-validation-report-template.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/godot-runtime-validation-report-template.zh-CN.md)
- [framework-gap-backlog.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-gap-backlog.zh-CN.md)

当前状态：
- `runtime-validation` 主计划中的文档与治理类任务已完成。
- Godot 已具备：
  - 最小行为回归保护
  - 真实项目验证基线
  - 验证报告模板
  - 缺口台账回流入口

计划完成度：

| TODO | 状态 | 说明 |
|------|------|------|
| `TODO-S1` | 已完成 | Cocos 真实项目验证基线与模板已建立 |
| `TODO-S2` | 已完成 | 主链路诊断与排障闭环文档已补齐 |
| `TODO-S3` | 已完成 | 缺口台账已建立并开始使用 |
| `TODO-C1` | 已完成 | 三套适配器能力矩阵已建立 |
| `TODO-C2` | 已完成 | 导出面/单入口语义已单独治理 |
| `TODO-C3` | 已完成 | Unity / Godot 最小可用标准已建立 |
| `TODO-G1` | 已完成 | 验证交付物治理文档已建立 |
| `TODO-G2` | 已完成 | 自动化验证策略已沉淀 |

偏离检查：
- 无偏离。
- 当前推进仍然符合“Cocos 主验证链路，Unity / Godot 跟随收口”的既定方向。

仍未完成的现实项：
- 首份 Godot 真实项目验证报告尚未产出。
- 这属于 `plan` 外的后续验证执行，不是本 `plan` 本身漏写。

### 2.3 项 3：框架级 runtime review

关联文档：
- [framework-runtime-review.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/framework-runtime-review.zh-CN.md)

当前状态：
- 已完成 2026-04-01 这一轮 review。
- review 已覆盖：
  - `asset diagnostics retention` 的 spec/plan 状态
  - Godot 基线/模板/回归状态
  - logger JSDoc 乱码修复
  - mojibake 巡检补强

当前结论：
- 没有新的 `P0` runtime blocker。
- 仍保留两个 `P2` 级 follow-up：
  - Godot 缺真实项目验证报告样本
  - 资源诊断保留策略尚未实施

偏离检查：
- 无偏离。
- review 结果与当前仓库状态一致，没有把“已规划”写成“已实现”。

## 3. 当前明确未完成项

### 3.1 代码未启动项
- `asset-diagnostics-retention-plan` 已全部完成。

### 3.2 工程验证未闭环项
- Godot 首份真实项目验证报告未产出。
- Unity 真实项目资源生命周期验证样本仍缺。

### 3.3 持续治理项
- 公开 API 中文注释乱码巡检还应继续扩覆盖。

## 4. 当前是否偏离

结论：没有明显偏离。

原因：
- `asset-release` 已完成的边界没有被重新打开。
- 新议题已经拆成独立 `spec / plan`，没有继续混在旧计划里。
- 真实项目验证与适配收口仍围绕单入口导出、统一公开语义和构建链路稳定性推进。
- review、backlog、handoff 三者已经建立基本联动。

## 5. 建议执行顺序

如果下一轮继续推进，建议顺序如下：

1. 基于真实 Godot 项目产出首份验证报告，并回流 backlog
2. 如真实项目中发现新的诊断保留边界问题，再单独开 follow-up
3. 做一次公开 API 中文注释专项复核，持续补 `check-mojibake` 规则
