# 更新日志 (Changelog)

本项目所有重要的版本演进、新增模块、性能优化与架构变更均记录在此文件中。版本号遵循[语义化版本 2.0.0](https://semver.org/lang/zh-CN/)。

---

## [1.5.0] - 2026-12-04

### ✨ 新增功能 (Added)
- **防坏档双槽自愈与防篡改本地存档 (`ResilientStorageBackend`)**：
  - 支持包装任意平台 `IStorageBackend`（Cocos / Godot / Unity / 小游戏 / Web），写入时自动维护主备 A/B 双槽原子轮换，断电或闪退写坏主槽时自动从健康备槽静默恢复。
  - 内置纯 TypeScript 实现的 `SHA-256` 与键名绑定 `HMAC-SHA256` 签名信封（零原生依赖），防止玩家直接修改本地存档数值或跨键复制替换。
- **跨端离线热更清单打包器 CLI (`fl-framework manifest`)**：
  - 新增 `scripts/generate-manifest-cli.cjs`，一键扫描构建产物目录生成 `version.manifest` 与带文件字节大小及 MD5 摘要的 `project.manifest`。
- **离线配置表编译与强类型生成 CLI (`fl-framework gen-table`)**：
  - 新增 `scripts/generate-datatable-cli.cjs`，支持将 `CSV` / `TSV` / `JSON` 原始表批量编译为紧凑 JSON 数据包，并自动推断字段类型生成只读 TypeScript 接口与 `DataTableSchema` 定义文件。

### 🧹 工程治理 (Chore)
- 归档历史阶段性评审草稿至 `docs/archive/`，收敛文档目录结构。
- 新增 CNB 云原生流水线（`.cnb.yml`）全量门禁验证与 GitHub 自动镜像备份支持。

---

## [1.4.0] - 2026-12-04

### ✨ 新增功能 (Added)
- **强类型配置表按需子包 (`fl-framework/datatable`，约 `9 KB` minified)**：
  - 新增 `DataTable` 与 `DataTableModule`，提供 `O(1)` 单列/复合主键查询（`composeDataTableKey`）、唯一二级索引（`getByUniqueIndex`）与分组二级索引（`getByGroupIndex`，未命中零分配）。
  - 支持并发去重懒加载（`registerLoader` / `preloadTablesAsync`）、启动期跨表外键完整性校验（`validateAllOrThrow`）与影子表事务级热补丁替换（`applyHotPatch`）。
- **跨引擎通用热更新核心与 Godot / Unity 热更后端 (`fl-framework/hot-update`)**：
  - 抽象跨端差分清单规划与断点续传引擎 `ManifestFileHotUpdateBackend`，内置启动崩溃计数与自动回滚保护。
  - 新增 `GodotHotUpdateBackend`（`user://` 覆盖目录 + `ProjectSettings.load_resource_pack` `.pck` 挂载 + 脚本热覆盖）。
  - 新增 `UnityHotUpdateBackend`（`persistentDataPath` 覆盖目录 + PuerTS ESModule 热覆盖映射 + Addressables Catalog / HybridCLR 补充元数据钩子）。
- **多引擎工程 CLI 与隔离基准测试套件**：
  - 新增统一命令行入口 `fl-framework`（`create` 三端商业工程脚手架、`sync` 自动探测引擎同步对应 Profile 产物、`info` 产物摘要）。
  - 新增 `npm run bench`（`scripts/run-benchmarks.mjs`）隔离 V8 微基准与回归阈值门禁。

---

## [1.3.1] - 2026-12-04

### ⚡ 性能优化 (Performance)
- **核心容器与池化热路径全面硬化至 `O(1)` 与近零 GC**：
  - `Queue` 重构为 2 的幂次环形缓冲区，`dequeue` 由 `O(N)` 降至严格 `O(1)`。
  - `ReferencePool` 采用 LIFO 数组栈 + `Symbol` 槽位 `O(1)` 归还去重，吞吐提升 **4.96x**（稳态 `0 B/op`）。
  - `ObjectPool` 引入按名空闲栈与链表节点池复用，500 容量池 `spawn/unspawn` 提速 **48.1x**。
  - `EventPool` 新增按宿主反向索引（`unsubscribeByOwner` 达 `O(K)`）与重入安全游标栈，派发吞吐提升 **2.84x**（`0 B/op`）。
  - `FLFrameworkLaunch.getModule` 增加 `Map` 构造函数直达缓存，高频获取模块降至 `O(1)`。
- **UI、资源、网络与 MVVM 热路径优化**：
  - `VirtualListController` 支持节点池复用与 `Float64Array` 前缀和二分查找不定高列表，滚动更新吞吐提升 **17.3x**。
  - `LengthPrefixedPacketFramer` 增加完整单帧零拷贝切片快路径与峰值缓冲自动缩容。
  - `fl-framework/protobuf` 纯闭包反射编解码优化变长整数与 UTF-8 读写热路径。

---

## [1.3.0] - 2026-11-24

### ✨ 新增功能 (Added)
- **纯 TypeScript 严格类型内核全面收口**：全仓库启用 `strictNullChecks: true`，消除隐式空值风险。
- **5 套隔离构建 Profile + 双形态产物**：支持 `core`、`cocos`、`godot`、`unity`、`all` 独立打包，同时输出单文件 `.mjs/.min.mjs` 与支持打包器 `/*#__PURE__*/` 极致摇树的模块化 `esm/` 目录，各 Profile `.d.ts` 零宿主全局污染。
- **全套跨端业务核心模块完备**：补齐 5 层商业 UI 栈（含弹窗队列与截图冻结协调器）、`TimerModule`、`AudioModule`（5 总线混音 + BGM 压栈 + 语音 Ducking）、分级 `StorageModule`、`RedDotModule`、`GuideModule`、`LocalizationModule`。
- **零 `eval` / 零 `Function` 小游戏合规体系**：`fl-framework/protobuf`、`fl-framework/mvvm` 与 `fl-framework/minigame`（微信 `wx` / 抖音 `tt` / 支付宝 `my` / 快游戏 `qg`）全套就绪并通过 `check:no-eval` 制品扫描门禁。
