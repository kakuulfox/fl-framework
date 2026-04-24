---
name: runtime-profiler-default-diagnostic-sinks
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

`RuntimeProfilerModule` 已经具备诊断包生成与 sink 分发协议，但业务项目仍需要自己从零实现内存留档、文件载荷、远程上传队列。对后续 Cocos/Godot 双商业项目来说，这会让 profiler 的接入成本偏高，也容易导致每个项目的诊断导出格式不一致。

## 目标

- 提供框架内置、跨引擎可复用的默认诊断包 sink 套件。
- 让业务项目能直接注册内存 sink、文件载荷 sink、远程队列 sink。
- 保持核心无 HTTP/文件系统强依赖；真实上传、保存和平台下载由业务或 adapter 消费 sink 产物。
- 更新导出、测试和文档，使 Cocos/Godot 项目可以按同一套 API 接入。

## 范围

涉及：
- `src/diagnostics/runtime-profiler-default-sinks.ts`
- `src/diagnostics/index.ts`
- `src/fl-framework-core.ts`
- `tests/regression/index.ts`
- `docs/runtime-profiler-mobile-console.zh-CN.md`
- `src/modules/diagnostics/SKILL.md`
- `SKILL.index.json`

不涉及：
- 内置真实 HTTP 客户端、平台文件系统、浏览器下载 API 或鉴权。
- Cocos 示例 UI 大改版。
- Godot adapter 的具体采样接入。

## 验收标准

- [ ] 提供 Memory sink，可保留最近 N 个诊断包并支持查询/清空。
- [ ] 提供 File payload sink，可生成 JSON 文本、建议文件名、MIME、字节数等载荷信息。
- [ ] 提供 Remote queued sink，可把诊断包入队，支持 peek/dequeue/remove/clear。
- [ ] 提供默认 sink 创建与注册 helper，业务可一行注册到 `RuntimeProfilerModule`。
- [ ] 新增公开 API 从 diagnostics namespace 和顶层 core 导出。
- [ ] 回归测试覆盖三类 sink、注册 helper、队列行为和 action dispatch。
- [ ] 文档说明同步到 Runtime Profiler 文档和 diagnostics skill。
- [ ] TypeScript、回归测试、Cocos 构建检查、OSpec verify 均通过。
