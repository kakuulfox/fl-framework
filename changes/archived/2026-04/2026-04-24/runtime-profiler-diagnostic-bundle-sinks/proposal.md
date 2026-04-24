---
name: runtime-profiler-diagnostic-bundle-sinks
status: archived
created: 2026-04-24T00:00:00.000Z
affects:
  - src/diagnostics
  - docs/runtime-profiler-mobile-console.zh-CN.md
  - tests/regression/index.ts
flags:
  - public_api_change
  - cross_module
  - multi_file_change
---

## 背景

上一轮已经让 `RuntimeProfilerModule` 能生成包含环境、控制项、Inspector、报告文本的诊断包，但诊断包目前只能复制或由调用方自行处理。对商业项目和后续 Godot 接入来说，这还不够：移动端玩家反馈、QA 留档、远程上报、文件落盘或自建后台都需要一个稳定的框架级出口，而不应该写死在 Cocos 示例 UI 里。

## 目标

- 在核心 diagnostics 模块提供跨引擎的诊断包 sink/dispatch 协议。
- 允许业务或 adapter 注册内存、文件、远程、自定义 sink，并由核心统一分发诊断包。
- 将控制面板 action 接入同一套分发能力，让 UI 只调用框架 action，不直接关心上报实现。
- 更新测试、文档和模块技能说明，为 Cocos/Godot 双项目接入预留一致 API。

## 范围

涉及：
- `src/diagnostics/runtime-profiler-types.ts`
- `src/diagnostics/runtime-profiler-module.ts`
- `tests/regression/index.ts`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`

不涉及：
- 真实 HTTP 上传客户端、云端协议或账号鉴权。
- Cocos 示例 UI 的大改版。
- Godot adapter 的具体实现。
- 异步队列、重试、压缩和离线持久化的完整产品化实现。

## 验收标准

- [ ] 核心模块暴露注册、移除、清空、查询诊断包 sink 的 API。
- [ ] `dispatchDiagnosticBundle()` 可生成一次诊断包并分发到指定或全部启用 sink。
- [ ] 分发结果能表达成功、失败、未处理、路径、URL、文本和元数据。
- [ ] `dispatchBundle` inspector action 可通过统一 action 协议触发。
- [ ] 回归测试覆盖 sink 注册、指定 sink、缺失 sink、action 分发和无 sink 失败场景。
- [ ] 文档说明同步到移动端日志/Profiler 文档和 diagnostics 技能。
- [ ] TypeScript、回归测试、Cocos 构建检查、OSpec verify 均通过。
