---
name: add-scoped-storage-module
status: archived
created: 2026-05-04T00:00:00.000Z
affects:
  - src/storage
  - adapter/cocos
  - adapter/godot
  - adapter/unity
flags: []
---

## 背景

当前框架只有本地化模块内的 `ILocalizationStorage`，它只负责语言偏好持久化，不能作为通用本地存储能力复用。项目侧，尤其是网游项目，常见数据需要按层级隔离：全局配置、账号缓存、角色存档、会话级临时数据等。如果每个宿主项目都直接使用 `localStorage`、`sys.localStorage`、Godot 文件或 Unity PlayerPrefs，会导致跨引擎迁移、命名隔离、清理策略和测试都分散在业务层。

## 目标

- 增加独立的 `StorageModule`，提供统一的字符串与 JSON 读写、删除、清空、存在性检查。
- 支持分级 scope：全局、账号级、角色级、会话级，以及自定义 scope。
- 支持命名空间隔离，避免框架、项目和第三方数据 key 冲突。
- 提供可替换的 `IStorageBackend`，允许 Cocos、Browser、Godot、Unity 等宿主按平台接入。
- 保持同步接口优先，便于接入 `localStorage`、`sys.localStorage`、PlayerPrefs 这类本地 KV 能力。

## 范围

**涉及：**
- 新增 `src/storage` 核心模块与导出。
- 新增 browser memory/localStorage backend。
- 新增 Cocos `sys.localStorage` backend。
- 新增 Godot/Unity 可注入 hook backend。
- 回归测试覆盖 scope key 生成、JSON、清理、fallback、adapter backend。

**不涉及：**
- 加密、压缩、云端同步。
- 大文件存储、IndexedDB、Godot 文件系统落盘细节。
- 自动账号/角色生命周期绑定，项目侧仍通过显式 scope context 控制。

## 验收标准

- [ ] 框架可通过 `StorageModule` 按 global/account/character/session scope 存取数据。
- [ ] Cocos backend 可代理 `sys.localStorage`。
- [ ] Browser backend 可代理 `globalThis.localStorage`，无 localStorage 时可静默 no-op/内存 fallback。
- [ ] Godot/Unity backend 可通过 hooks 接入项目侧持久化能力。
- [ ] 新能力从 core、profile entry 和 adapter index 正确导出。
- [ ] `tsc`、回归测试、release build 通过。
