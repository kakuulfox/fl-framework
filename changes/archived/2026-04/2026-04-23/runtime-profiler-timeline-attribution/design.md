---
feature: runtime-profiler-timeline-attribution
created: 2026-04-23
---

# Design

## 数据模型

Timeline 使用数组 ring buffer 保存事件，事件包含 category、name、source、severity、owner、correlationId、tags 和小型 data payload。

资源归因使用 `Map<string, RuntimeProfilerResourceAttribution>` 保存，以稳定 id upsert。记录包含 kind、key、source、owner、CPU/GPU 内存估算、dependencies 和 tags。

## 查询模型

Timeline 支持按 category、severity、source、searchText、sinceSequence、limit 和 reverse 查询。

资源归因支持按 kind、ownerType、source、searchText、limit 和 reverse 查询。

## Snapshot

`captureSnapshot()` 读取当前查询结果并构建 summary。UI 或远程诊断只消费 snapshot 字段，不直接读取内部缓存。

## 跨引擎边界

核心模块不依赖 Cocos/Godot/Unity 类型。引擎 adapter 负责采集引擎数据并上报到 RuntimeProfilerModule。