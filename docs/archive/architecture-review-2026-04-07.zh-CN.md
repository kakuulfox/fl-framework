# FL-Framework 架构复核结论
> 更新时间：2026-04-07
> 复核范围：单入口导出、模块边界、文档一致性、历史兼容层

## 1. 结论摘要

当前框架整体方向仍然正确：
- 核心层与适配器层的分层已经形成
- 单入口导出策略已成为明确约束
- Cocos 主链路可作为当前事实标准
- 资源释放与网络 RPC 这两条主能力链已经成形

但从长期演进角度看，当前仍有几处值得持续关注的结构点。

## 2. 主要发现

### F1：默认根入口仍直接绑定 Cocos 语义

- 位置：[src/fl-framework.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/fl-framework.ts:9)
- 现状：根入口直接 `export * from "./entries/fl-framework.cocos"`
- 影响：
  - 默认语义天然偏向 Cocos
  - 对“多引擎共用单入口”的长期心智模型不够中性
  - 后续如果想把默认入口改为 profile 驱动或更中性的 facade，会涉及兼容治理
- 当前判断：
  - 这不是立即要改的 bug
  - 但它是当前单入口策略里最值得持续关注的设计债务之一

### F2：`task` 命名空间边界偏宽

- 位置：[src/task/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/task/index.ts:9)
- 现状：
  - `task` 既导出业务任务模块
  - 也导出基础异步任务链、任务池、代理任务等底层设施
- 影响：
  - 对项目侧很方便
  - 但会弱化“模块职责”和“基础设施职责”的边界
  - 后续治理公开导出面时，容易出现到底哪些属于稳定业务 API、哪些只是基础设施复用能力的争议
- 当前判断：
  - 这是可接受的实用折中
  - 但建议后续在公开导出面文档里把这块单独标成“宽边界命名空间”

### F3：`localization` 仍保留历史兼容拼写导出

- 位置：[src/localization/index.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/localization/index.ts:5)
- 现状：
  - 同时导出 `i-localization-module`
  - 也保留 `i-locallization-module` 旧拼写兼容入口
- 影响：
  - 兼容旧项目是有价值的
  - 但新维护者如果不知情，会误以为这是重复设计或命名错误未治理
- 当前判断：
  - 保留兼容层是合理的
  - 但应明确标注为“兼容层，而不是主接口”

### F4：OSpec 生成的模块文档与真实源码目录容易产生混淆

- 位置示例：
  - [src/modules/asset/SKILL.md](/E:/project/cocos/workspace/godmud/fl-framework/src/modules/asset/SKILL.md)
  - [docs/api/module-asset.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/api/module-asset.md)
- 现状：
  - 模块文档文件位于 `src/modules/*`
  - 真实源码位于 `src/<module>`
- 影响：
  - 新维护者容易把 `src/modules/*` 误认为真实实现目录
  - 文档若继续沿用“逻辑目录 = 源码目录”的写法，会造成接手认知成本
- 当前判断：
  - 这不是代码问题，是知识层建模问题
  - 本轮已经把高价值模块文档中的“模块路径”改成真实源码路径，后续可继续全量统一

## 3. 当前不建议立即动的点

- 不建议为了“理论更纯粹”马上拆散 `task` 命名空间
- 不建议现在就强行把默认根入口从 Cocos 改掉
- 不建议移除 `localization` 的旧拼写兼容导出

原因很简单：
- 这些点都牵涉既有项目接入和公开导出契约
- 当前更优先的是文档治理、真实项目验证和能力收敛

## 4. 建议的后续顺序

1. 继续把其余模块级 `SKILL.md` / `docs/api/module-*.md` 从骨架补成真实说明
2. 在公开导出面文档里补充 `task` 宽边界说明与 `localization` 兼容层说明
3. 等 Unity / Godot 真实项目验证再推进一轮后，再评估是否要调整默认根入口策略

## 5. 一句话判断

当前框架的主要问题已经不再是“架构方向错了”，而是“哪些历史兼容和实用折中要继续保留，哪些需要随着验证结果逐步收敛成更稳定的公开契约”。
