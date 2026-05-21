---
feature: cocos-js-hot-update-backend
created: 2026-05-20
---

## 实施阶段

### 阶段 1: Spike 与对照

- 对照 Cocos 原生 `AssetsManager` 行为。
- 确认 JSB 环境可用下载与二进制写文件 API。
- 给出 Windows/Android/iOS 可行性结论。

### 阶段 2: 最小 JS backend

- 实现 manifest 单次读取。
- 实现 diff、下载计划和无下载 up-to-date。
- 实现 Windows 上的资源下载、md5 校验、slot ready。

### 阶段 3: 发布阶段闭环

- 覆盖 preload、activate、force_activate。
- 覆盖 rollback、rollback_to_embedded。
- 接入模板弹窗和进度条。

### 阶段 4: 失败恢复

- 断点续传。
- 临时目录启动修复。
- md5 失败重下。
- CDN 404、manifest 缓存、写入失败错误分类。

### 阶段 5: 平台验收

- Windows 自动化。
- Android 真机/模拟器。
- iOS 真机/模拟器。
- 更新文档与 SOP。

## 并行策略

新 JS backend 与现有 AssetsManager backend 并存。默认不替换已验收后端，先通过配置切到 JS backend 完成验收。
