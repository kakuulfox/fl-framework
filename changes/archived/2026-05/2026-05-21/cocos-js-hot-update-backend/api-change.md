---
feature: cocos-js-hot-update-backend
created: 2026-05-20
---

## API 变更

### 新增后端工厂

```ts
createCocosJsHotUpdateService(options: CocosJsHotUpdateOptions): FLHotUpdateService
```

### 新增后端类

```ts
class CocosJsHotUpdateBackend implements hotUpdate.HotUpdateBackend
```

### 模板配置开关

```json
{
  "hotUpdate": {
    "backend": "assets-manager"
  }
}
```

兼容值：

- `"assets-manager"`：Cocos `native.AssetsManager` 后端，仍是模板默认值。
- `"js"`：框架纯 JS 自管热更新后端。

`useNativeUpdater` 保留用于兼容旧配置；当 `backend` 缺省且 `useNativeUpdater=true` 时，继续走 `assets-manager`。

### 下载器接口

```ts
interface CocosJsHotUpdateDownloader {
  download(request: CocosJsHotUpdateDownloadRequest): Promise<CocosJsHotUpdateDownloadResponse>;
}
```

用于隔离默认实现和测试故障注入。请求支持 `text` 与 `arraybuffer` 两种响应类型、超时和单请求进度回调。

`CocosJsHotUpdateDownloadRequest` 增加 `storagePath` 可选字段；`CocosJsHotUpdateDownloadResponse` 增加 `writtenToFile` / `storagePath` 可选字段。默认下载器的策略是：

- `version.manifest` / `project.manifest` 仍用 XHR 文本读取。
- native 环境的资源文件在传入 `storagePath` 时优先使用 `native.Downloader` 直接写入目标路径，临时后缀为 `.fl-download`。
- 非 native、无 `native.Downloader`、或测试注入下载器时回落到 XHR，由 JS 后端落盘。
- 即使资源由 `native.Downloader` 写入，md5/size 校验、slot 提交、active 状态仍由 JS 后端统一负责。

### 文件系统扩展

`CocosHotUpdateFileUtils` 新增可选能力：

- `writeDataToFile(data, fullPath)`
- `getDataFromFile(filename)`
- `fullPathForFilename(filename)`
- `renameFile(oldPath, newPath)`
- `listFilesRecursively(dirPath, files)`

这些能力不会破坏现有 native backend；JS backend 会优先使用二进制写入和目录 rename，缺失时使用受控 fallback 或显式失败。

### 故障注入

测试环境可以传入自定义 `downloader` 和 `fileUtils` 模拟：

- manifest 404
- asset 404
- timeout
- md5 mismatch
- write failure
- interrupted commit
- CDN stale manifest
