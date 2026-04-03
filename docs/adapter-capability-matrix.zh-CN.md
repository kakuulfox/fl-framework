# 适配器能力矩阵

> 更新时间：2026-03-31
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目的：用统一视角对照 `Cocos / Unity / Godot` 当前适配能力，作为后续收口优先级判断基线

## 1. 状态定义
- `已完成`：框架仓库内已有完整入口、基础文档和回归或主链路验证支撑
- `部分完成`：已有结构与公开语义，但仍依赖项目侧 bridge / 示例工程 / 真实项目验证
- `缺失`：当前仓库尚未形成可直接使用的稳定能力面

## 2. 总览结论
- `Cocos`：当前主验证链路，已进入真实项目验证阶段
- `Unity`：适配骨架完整，资源 / UI / Entity / 网络 / bootstrap 已有统一入口，但仍处于“项目可继续接入”阶段
- `Godot`：与 Unity 类似，已具备骨架与公开入口，但工程级验证深度仍弱于 Cocos

## 3. 能力矩阵

| 能力维度 | Cocos | Unity | Godot | 说明 |
|------|------|------|------|------|
| 单入口导出 | 已完成 | 已完成 | 已完成 | 三套适配器均已通过 `src/entries` 聚合导出 |
| bootstrap | 已完成 | 部分完成 | 部分完成 | Cocos 已主链路验证；Unity / Godot 已有标准绑定入口，但缺真实项目验证 |
| 资源加载 helper | 已完成 | 部分完成 | 部分完成 | 三者都有 asset helper；Cocos 已形成主链路验证 |
| 资源释放 backend | 已完成 | 部分完成 | 部分完成 | Unity / Godot 已有 release backend 注入点与回归保护，但仍需项目 bridge 验证 |
| bundle / 统一资源语义 | 已完成 | 部分完成 | 部分完成 | 统一语义已明确，Cocos 已实际使用，Unity / Godot 仍主要依赖项目 bridge 落地 |
| UI helper / group | 已完成 | 部分完成 | 部分完成 | Unity / Godot 已有 helper 骨架，但缺项目级挂载验证 |
| Entity helper / group | 已完成 | 部分完成 | 部分完成 | 与 UI 类似 |
| Network helper / bootstrap | 已完成 | 部分完成 | 部分完成 | 都有通道帮助器；Cocos 主链路可跑，Unity / Godot 仍偏宿主桥接骨架 |
| 默认 JSON codec 适用性 | 部分完成 | 部分完成 | 部分完成 | 三者都只适合联调与基础验证，不建议直接作为生产协议实现 |
| 调试与诊断链路 | 已完成 | 部分完成 | 部分完成 | 核心诊断能力已存在，但 Cocos 的项目验证路径最清晰 |
| README / 接入文档 | 已完成 | 已完成 | 已完成 | 三套适配器均有中文 README，Unity / Godot 已补真实项目验证基线文档 |
| 工程级真实项目验证 | 部分完成 | 缺失 | 缺失 | 当前只有 Cocos 进入真实项目验证准备阶段 |

## 4. 各适配器现状判断

### 4.1 Cocos
当前定位：
- 不是示意模板，而是主接入适配层
- 已覆盖 `bootstrap / asset / ui / entity / network`
- 已与资源 ownership、bundle policy、调试接口形成闭环

当前结论：
- 可以作为真实项目验证主链路
- 后续重点不再是“有没有能力”，而是“真实项目下是否稳定、诊断是否够用”

### 4.2 Unity
当前定位：
- 宿主绑定骨架已建立
- 已提供 `bindUnityFrameworkAdapters`、asset helper、release backend、UI/Entity helper、network helper

当前结论：
- 已具备“项目可继续接入”的基础
- 下一阶段重点是补能力矩阵中的缺口验证，而不是重写架构
- 最关键依赖仍然是项目侧 `bridge / resolver / socket lifecycle` 落地

### 4.3 Godot
当前定位：
- 与 Unity 类似，处于“骨架已具备，可继续接入”的阶段
- 已提供 `bindGodotFrameworkAdapters`、asset helper、release backend、UI/Entity helper、network helper

当前结论：
- 当前更需要真实项目验证与示例工程支撑
- 适配层边界应继续保持在统一语义与宿主翻译层，不应把具体项目规则直接固化进框架仓库

最小可用判断的完整说明参考：
- [adapter-minimum-viable-standard.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-minimum-viable-standard.zh-CN.md)

## 5. 最小收口标准

### 5.1 Cocos
满足以下条件可视为本轮通过：
- 主链路验证清单完成至少一轮
- 问题有报告、有分类、有结论
- 无未解释的高优先级资源或网络异常

### 5.2 Unity / Godot
满足以下条件可视为“最小可用收口”：
- 有稳定的 bootstrap 入口
- 有可接入的 asset helper 与 release backend 注入点
- 有 UI / Entity / network helper 公开能力
- 可以通过单入口导入使用
- README 足以指导项目侧补 bridge / resolver / socket 生命周期

## 6. 下一步优先级
1. 先推进 Cocos 真实项目验证，形成实际问题样本
2. 再根据能力矩阵补 Unity / Godot 的最小可用验证
3. 最后再决定是否需要把某些增强能力上收为统一框架能力

## 7. 备注
这份矩阵的用途是帮助判断“先补哪块”，不是要求三套适配器在短期内达到完全同构的工程成熟度。

