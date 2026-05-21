---
feature: cocos-js-hot-update-backend
created: 2026-05-20
---

## 架构目标

新增纯 JS `CocosJsHotUpdateBackend`，替代 `AssetsManager` 的检查与下载黑盒，但继续复用现有框架热更协议、版本槽、active state、search paths、弹窗和进度条。

目标链路：

```text
FLHotUpdateService
  -> CocosJsHotUpdateBackend
    -> ManifestCoordinator
      -> version.manifest 单次读取
    -> flReleaseGate 决策
    -> project.manifest 按需读取
    -> DownloadPlanner
    -> ResourceDownloader(native.Downloader transport / XHR fallback)
    -> FileCommitter
    -> CocosHotUpdateFileVersionStore
```

## 目录与状态

```text
root/
  active.json
  history.json
  slots/
    1.1.24/
      state.json
      project.manifest
      version.manifest
      main.js
      assets/...
    1.1.25_temp/
      download-state.json
      project.manifest
      version.manifest
      assets/...
```

`_temp` 目录只表示下载中或等待提交。只有全部资源校验通过后，才允许迁移为正式 slot 并写入 ready/candidate 状态。

## 单次读取原则

每轮检查只能有一个 coordinator 读取 `version.manifest`。读取结果作为本轮 snapshot 传给后续所有判断：

```text
read version.manifest
  -> normalize release gate
  -> if disabled/rollback: 不读 project.manifest
  -> if preload/activate/force_activate 需要下载: 读 project.manifest
```

`main.js` bootstrap 不再单独拉取远端发布门控。启动前只能根据本地 `active.json` 和本地 ready slot 恢复搜索路径。远端是否放行由业务启动后的 JS coordinator 统一判断；如果后续确认需要启动前激活，则通过本地已缓存的 release snapshot 或 native bridge 再另开方案，不在本 change 中用多套读取逻辑回退。

## 参考 Cocos 原生行为

需要对齐或等价替代的原生能力：

- 检查阶段先用轻量 manifest，必要时再拉完整 manifest。
- 下载阶段写入临时目录。
- 下载完成后再整体提交。
- 校验失败的资源必须重下。
- 失败资源可重试。
- 中断后可以恢复。
- 搜索路径必须在业务脚本加载前恢复。

资源文件下载在 native 环境优先复用 Cocos 暴露给 JS 的 `native.Downloader`，但它只作为传输层：manifest 解析、diff、release gate、slot 提交、回退和 search path 状态仍全部由 `CocosJsHotUpdateBackend` 负责。这样可以拿到 Cocos 原生下载器已有的临时文件、Range/resumeData 续传能力，同时避免重新回到 `AssetsManagerEx` 的黑盒状态机。

## 风险

- JSB 二进制写文件能力需要先 spike；当前实现会 runtime probe `native.fileUtils.writeDataToFile`，资源下载则优先使用 `native.Downloader` 直接落盘。
- iOS 后台杀进程和文件写入路径必须真机验证。
- 自研下载器不能只在 Windows 成功就认为可用。
