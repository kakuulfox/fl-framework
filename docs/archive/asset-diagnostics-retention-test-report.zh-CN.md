# 资源诊断记录保留策略测试报告

> 关联 Spec：`docs/asset-diagnostics-retention-spec.zh-CN.md`
> 关联 Plan：`docs/asset-diagnostics-retention-plan.zh-CN.md`
> 测试日期：2026-04-01
> 测试环境：
> - OS：Windows
> - Shell：PowerShell
> - Node.js：`v22.12.0`
> - npm：`11.0.0`

## 测试总结

| 指标 | 数值 |
|------|------|
| 回归测试总数 | 187 |
| 回归测试通过 | 187 |
| 回归测试失败 | 0 |
| 构建场景总数 | 1 |
| 构建场景通过 | 1 |
| 构建场景失败 | 0 |
| 总体通过率 | 100% |

本轮验证覆盖了资源诊断记录保留策略的四类核心语义：
- 默认模式兼容：默认快照继续包含 released history
- 历史裁剪：支持时间窗口与最大数量上限
- 快照过滤：支持 `activeOnly / includeReleasedHistory / includeHistorySummary`
- 公开 API：支持项目侧与 Cocos helper 侧显式配置诊断保留策略

## 重点测试覆盖

| 测试文件 | 测试用例 | 覆盖范围 |
|----------|----------|----------|
| `tests/regression/index.ts` | `asset module dump diagnostics snapshot aggregates state` | 默认快照聚合语义 |
| `tests/regression/index.ts` | `asset module released history retention window prunes expired records` | 时间窗口裁剪 |
| `tests/regression/index.ts` | `asset module released history max count prunes oldest records` | 历史数量上限裁剪 |
| `tests/regression/index.ts` | `asset module default snapshot respects default include released history config` | 默认视图受公开配置影响 |
| `tests/regression/index.ts` | `asset module dump diagnostics snapshot supports filtered views` | 快照过滤视图 |
| `tests/regression/index.ts` | `asset module diagnostics retention public apis update config` | 公开配置 API |
| `tests/regression/index.ts` | `cocos asset helper diagnostics retention apis proxy asset module` | Cocos helper 透传 |

## 验证结论

### 1. 默认模式兼容
验证结果：
- 默认 `dumpDiagnosticsSnapshot()` 继续包含 released history
- 默认 `retentionConfig` 为：
  - `releasedHistoryRetentionSeconds = null`
  - `maxReleasedHistoryCount = null`
  - `defaultIncludeReleasedHistory = true`

结论：
- 没有破坏原有“释放后仍可诊断”的兼容语义

### 2. 裁剪模式
验证结果：
- 开启 `releasedHistoryRetentionSeconds` 后，超出时间窗口的历史记录会被稳定裁剪
- 开启 `maxReleasedHistoryCount` 后，会按最旧 released history 优先裁剪
- 裁剪只针对历史态记录，不会误删当前态记录

结论：
- 时间窗口与数量上限两条裁剪链路都已生效

### 3. 过滤模式
验证结果：
- `activeOnly: true` 可切换为只看当前态记录
- `includeReleasedHistory: false` 可隐藏 released history，但保留历史摘要
- `includeHistorySummary: false` 可关闭历史摘要输出
- bundle 快照中的 `assetKeys` 会跟随当前视图收敛

结论：
- 快照过滤视图已可满足“只看当前问题”与“保留追溯信息”两类排障场景

### 4. 公开 API
验证结果：
- `IFLAssetModule` 已公开：
  - `getDiagnosticsRetentionConfig()`
  - `setDiagnosticsReleasedHistoryRetentionSeconds()`
  - `setDiagnosticsMaxReleasedHistoryCount()`
  - `setDiagnosticsDefaultIncludeReleasedHistory()`
- `CocosAssetHelper` 已同步提供对应透传能力

结论：
- 项目侧已不需要依赖内部字段来控制诊断历史策略

## 构建验证

### 场景：Cocos 构建链路
- 操作步骤：执行 `npm run build-script:cocos`
- 期望结果：JSDoc、导出检查、乱码检查、回归、rollup、uglify、d.ts 与 `docs/api` 全部通过
- 实际结果：通过
- 证据：
  - `Interface JSDoc check passed.`
  - `Adapter export check passed.`
  - `Mojibake check passed.`
  - `Regression tests passed.`
  - `[info] html generated at ./docs/api`
  - `Finished 'build'`

## 未覆盖场景

以下场景仍未纳入本议题自动化测试，但不影响本计划完成判定：
- 真实项目里长会话运行数小时后的诊断数据采样
- 调试面板或监控系统对 `historySummary` 的可视化接入
- Unity / Godot 项目侧是否需要同步提供 helper 级诊断保留配置透传

## 结论

按 `docs/asset-diagnostics-retention-spec.zh-CN.md` 与 `docs/asset-diagnostics-retention-plan.zh-CN.md` 的验收口径：
- `TODO-S1 / TODO-S2 / TODO-S3 / TODO-C1 / TODO-C2 / TODO-G1 / TODO-G2` 已全部完成
- 默认语义保持兼容
- 新增裁剪、过滤和公开配置能力均已通过自动化验证

这轮资源诊断记录保留策略可以标记为完成。

