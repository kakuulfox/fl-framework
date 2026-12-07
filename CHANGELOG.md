# 更新日志 (Changelog)

版本号遵循[语义化版本 2.0.0](https://semver.org/lang/zh-CN/)。

---

## [1.5.1] - 2026-12-07

### 新增与优化
- **模块按需帧轮询与全局低内存回收广播 (`FLFrameworkLaunch`)**：
  - `FLFrameworkModule` 新增 `needsUpdate` 标识；非轮询模块（`StorageModule`、`DataTableModule`、`LocalizationModule`、`GuideModule`、`RuntimeDiagnosticsModule`）移出每帧 `update` 链表。
  - 新增 `FLFrameworkLaunch.notifyLowMemory(level)` 与 `sessionVersion` 会话代数，在内存告警（含小游戏 `onMemoryWarning`）时统一触发 `FLAssetModule`、`FLObjectPoolModule` 与 `HttpModule` 缓存清理。
- **纯客户端参数化结算日历与单调时钟 (`GameClock` & `timer.*`)**：
  - 在 `timer` 命名空间新增 `isSameResetDay`、`getCrossedResetDays`、`isSameResetWeek`、`getCrossedResetWeeks`、`isSameResetMonth`、`getNextDailyResetMs`、`getSecondsUntilNextDailyReset`、`getNextWeeklyResetMs`、`getSecondsUntilNextWeeklyReset` 与单调锚定 `GameClock`（支持自定义 `resetHour`、`utcOffsetMinutes`、`weekStartDay`，不耦合服务端协议）。
- **热更新滑动窗口实时网速与剩余时间计算 (`fl-framework/hot-update`)**：
  - 新增 `HotUpdateSpeedTracker`、`formatHotUpdateSpeed`、`formatHotUpdateEta`，自动扣除断点续传已存在基线字节，并在 `HotUpdateProgress` 中同步填充 `bytesPerSecond`、`averageBytesPerSecond` 与 `etaSeconds`。
- **调试面板命令注册与执行台 (`fl-framework/profiler`)**：
  - 新增 `RuntimeCommandRegistry` 与 `parseRuntimeCommandLine`，并在 `RuntimeProfilerModule` 中集成 `registerCommand` / `executeCommand` 与 `"commands"` 面板（正式包不引入 `profiler` 时零体积开销）。

---

## [1.5.0] - 2026-12-04

### 新增
- **双槽备份与签名存储后端 (`ResilientStorageBackend`)**：
  - 包装任意 `IStorageBackend`，写入时维护主备 A/B 双槽轮换，主槽损坏时自动从备槽恢复。
  - 内置纯 TypeScript 实现的 `SHA-256` 与键名绑定 `HMAC-SHA256` 签名校验。
- **热更新清单打包 CLI (`fl-framework manifest`)**：
  - 新增 `scripts/generate-manifest-cli.cjs`，扫描构建目录生成 `version.manifest` 与含文件大小、MD5 的 `project.manifest`。
- **离线配置表编译 CLI (`fl-framework gen-table`)**：
  - 新增 `scripts/generate-datatable-cli.cjs`，将 `CSV` / `TSV` / `JSON` 编译为 JSON 数据文件并生成只读 TypeScript 接口与 `DataTableSchema`。

### 工程维护
- 归档历史评审草稿至 `docs/archive/`。
- 配置 `.cnb.yml` 持续集成门禁与 GitHub 镜像同步。

---

## [1.4.0] - 2026-12-04

### 新增
- **静态配置表子包 (`fl-framework/datatable`)**：
  - 新增 `DataTable` 与 `DataTableModule`，支持单列/复合主键（`composeDataTableKey`）、唯一二级索引（`getByUniqueIndex`）与分组二级索引（`getByGroupIndex`）。
  - 支持并发去重懒加载（`registerLoader` / `preloadTablesAsync`）、跨表外键校验（`validateAllOrThrow`）与影子表事务热替换（`applyHotPatch`）。
- **跨端热更新核心与 Godot / Unity 后端 (`fl-framework/hot-update`)**：
  - 抽象通用清单差分与断点续传后端 `ManifestFileHotUpdateBackend`，支持启动健康计数与自动回滚。
  - 新增 `GodotHotUpdateBackend`（`user://` 覆盖目录、`.pck` 资源包挂载、脚本覆盖）。
  - 新增 `UnityHotUpdateBackend`（`persistentDataPath` 覆盖目录、PuerTS 模块覆盖、Catalog / HybridCLR 钩子）。
- **工程 CLI 与微基准脚本**：
  - 新增 `fl-framework` CLI（`create`、`sync`、`info`）。
  - 新增 `npm run bench`（`scripts/run-benchmarks.mjs`）V8 微基准测试脚本。

---

## [1.3.1] - 2026-12-04

### 性能优化
- `Queue` 改为 2 的幂次环形数组，`dequeue` 降为 `O(1)`。
- `ReferencePool` 改为 LIFO 数组栈 + `Symbol` 槽位 `O(1)` 归还去重。
- `ObjectPool` 增加按名空闲栈与链表节点池复用。
- `EventPool` 增加按 `owner` 反向索引（`unsubscribeByOwner` 为 `O(K)`）与重入游标栈。
- `FLFrameworkLaunch.getModule` 增加构造函数 `Map` 缓存。
- `VirtualListController` 支持 `Float64Array` 前缀和二分查找不定高列表。
- `LengthPrefixedPacketFramer` 增加完整单帧零拷贝切片路径与峰值缓冲缩容。

---

## [1.3.0] - 2026-11-24

### 新增
- 全仓启用 `strictNullChecks: true`。
- 支持 `core`、`cocos`、`godot`、`unity`、`all` 5 套独立构建 Profile，同时输出单文件 `.mjs/.min.mjs`、模块化 `esm/` 目录与独立 `.d.ts`。
- 补齐五层 UI 栈（含弹窗队列与截图冻结协调器）、`TimerModule`、`AudioModule`、`StorageModule`、`RedDotModule`、`GuideModule`、`LocalizationModule`。
- 新增 `fl-framework/protobuf`、`fl-framework/mvvm`、`fl-framework/minigame` 与 `check:no-eval` 制品扫描门禁。
