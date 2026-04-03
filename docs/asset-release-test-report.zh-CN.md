# 资源释放机制测试报告

> 关联 Spec：`docs/asset-release-spec.zh-CN.md`
> 关联 Plan：`docs/asset-release-implementation-plan.zh-CN.md`
> 测试日期：2026-04-01
> 测试环境：
> - OS：Windows
> - Shell：PowerShell
> - Node.js：`v22.12.0`
> - npm：`11.0.0`

## 测试总结

| 指标 | 数值 |
|------|------|
| 回归测试总数 | 158 |
| 回归测试通过 | 158 |
| 回归测试失败 | 0 |
| 构建场景总数 | 1 |
| 构建场景通过 | 1 |
| 构建场景失败 | 0 |
| 总体通过率 | 100% |

本轮验证重点覆盖了以下新增或近期补强场景：
- `asset module dump diagnostics snapshot aggregates state`
- `unity asset release backend supports partial bridge hooks`
- `bind unity framework adapters installs asset release backend`
- `godot asset release backend supports bridge and bind options`
- `asset module replaced runtime asset does not resolve stale object reference`
- `asset module release bundle blocks active cached assets`
- `asset module release unused bundles skips bundles with active cached assets`

## 回归测试详情

### 重点测试覆盖

| 测试文件 | 测试用例 | 覆盖范围 |
|----------|----------|----------|
| `tests/regression/index.ts` | `asset module ownership retain and release updates record info` | Task 2 |
| `tests/regression/index.ts` | `asset module scope dispose releases tracked leases` | Task 2 |
| `tests/regression/index.ts` | `asset module idle sweep clears unused asset cache` | Task 8 |
| `tests/regression/index.ts` | `asset module idle sweep clears unused bundle cache` | Task 8 |
| `tests/regression/index.ts` | `asset module bundle default policy uses idle unload by default` | TODO-BP4 |
| `tests/regression/index.ts` | `asset module persistent bundle does not auto unload` | TODO-BP4 |
| `tests/regression/index.ts` | `asset module manual only bundle can release manually but not automatically` | TODO-BP4 |
| `tests/regression/index.ts` | `asset module release bundle blocks active cached assets` | Bundle active cache 边界 |
| `tests/regression/index.ts` | `asset module release unused bundles respects policy and dump graph fields` | TODO-BP5 |
| `tests/regression/index.ts` | `asset module dump diagnostics snapshot aggregates state` | Diagnostics Snapshot |
| `tests/regression/index.ts` | `cocos asset helper debug apis proxy asset module` | Cocos 诊断接口透传 |
| `tests/regression/index.ts` | `unity asset release backend supports partial bridge hooks` | Unity release backend |
| `tests/regression/index.ts` | `bind unity framework adapters installs asset release backend` | Unity bootstrap 集成 |
| `tests/regression/index.ts` | `godot asset release backend supports bridge and bind options` | Godot release backend |
| `tests/regression/index.ts` | `asset module replaced runtime asset does not resolve stale object reference` | 陈旧对象引用修复 |

### 失败测试

本轮未出现失败测试。

## 集成 / 场景验证详情

### 场景 1：直接执行回归测试
- 操作步骤：执行 `npm run test:regression`
- 期望结果：全部回归测试通过
- 实际结果：通过
- 证据：输出 `Regression tests passed.`，并逐条打印 158 个 `[pass]` 用例

### 场景 2：Cocos 构建链路
- 操作步骤：执行 `npm run build-script:cocos`
- 期望结果：JSDoc、adapter export、乱码检查、回归测试、rollup、uglify、d.ts 与 `docs/api` 生成全部通过
- 实际结果：通过
- 证据：
  - `Interface JSDoc check passed.`
  - `Adapter export check passed.`
  - `Mojibake check passed.`
  - `Regression tests passed.`
  - `[info] html generated at ./docs/api`
  - `Finished 'build'`
- 复核说明：在文档重写完成后再次执行 `npm run build-script:cocos`，结果仍通过

## 未覆盖的测试场景

以下场景仍未纳入本轮自动化测试，但不影响本计划完成判定：
- Unity / Godot 在真实项目内的端到端资源生命周期验证
- 大规模项目中高频场景切换、超长会话运行下的压力释放数据采样
- 项目层资源分组规范与业务约束联动验证

## 遗留问题

本轮测试未发现阻塞性失败。当前遗留项主要是工程化验证范围：
- 继续把 Unity / Godot 适配层放进真实项目验证
- 持续观察资源诊断快照是否需要上收成更完整的项目侧可视化面板

## 结论

按当前 `spec` 与 `plan` 的验收口径，本轮资源释放机制相关任务已经完成，测试结果支持将该计划标记为完成。


