# FL-Framework 架构总览与交接文档
> 更新时间：2026-12-04（对应版本 `v1.5.0`）
> 适用场景：给维护者、业务接入负责人及协作 AI 提供完整的架构全景与演进结论

## 1. 一句话定位

`fl-framework` 是一套与具体游戏引擎解耦的商业级 TypeScript 游戏运行时框架：核心层以纯 TypeScript（`strictNullChecks: true`）承载全部通用客户端状态与生命周期，宿主渲染、节点树与平台 I/O 通过 **5 套隔离构建 Profile + 6 个按需子路径** 精确投递到 **Cocos Creator**、**Godot (GodotJS)**、**Unity (PuerTS)** 与 **小游戏宿主**。

---

## 2. 架构四层划分

### 2.1 内核基础与基础设施层
- 目录：`src/base`、`src/util`、`src/diagnostics`
- 职责：`FLFrameworkLaunch` 模块容器与优先级生命周期、`ReferencePool` 对象引用池、`FLFrameworkLinkedList`（节点池化复用）、`FLAsyncTaskQueue` 异步任务链、`FLLogger` 多 Sink 日志以及 `hasRuntimeProfilerTraceSinks()` 零开销追踪快路径。

### 2.2 通用业务运行时模块层（零引擎依赖）
- 目录：`src/event`、`src/fsm`、`src/procedure`、`src/task`、`src/timer`、`src/audio`、`src/asset`、`src/object-pool`、`src/ui`、`src/entity`、`src/network`、`src/http`、`src/storage`、`src/database`、`src/red-dot`、`src/guide`、`src/localization`
- 关键演进结论（`v1.5.0`）：
  - **内核热路径硬化**：环形缓冲 `Queue`、LIFO `ReferenceCollection`（`Symbol` 槽位去重，`0 B/op` 池化归还）、对象池按名 LIFO 空闲栈 + 链表节点缓存（`spawn`/`unspawn` 严格 `O(1)`）、`EventPool` 按宿主 `O(K)` 解绑与零 Map 操作重入游标栈、`FLFrameworkLaunch.getModule` 构造函数缓存（`O(1)`）。
  - **高可靠防篡改存档（`ResilientStorageBackend`）**：为 `StorageModule` 提供 A/B 双槽断电自愈备份与键名绑定 HMAC-SHA256 防篡改信封装饰器，兼容全平台存储后端。
  - **静态配置表子包（`fl-framework/datatable`）与离线导表 CLI**：按需提供 `DataTable` 与 `DataTableModule`，支持 `O(1)` 主键/唯一二级索引/多标签分组索引、并发去重懒加载、启动期跨表外键校验及事务性热补丁替换（`applyHotPatch`），配套 `fl-framework gen-table` 离线 CSV/TSV/JSON 编译与强类型生成工具。
  - **跨引擎热更新全栈闭环（`fl-framework/hot-update`）与清单打包 CLI**：内置共享清单差分与节流断点续传引擎（`ManifestFileHotUpdateBackend`），覆盖 Cocos、Godot（`user://` + `.pck` 挂载 + 脚本覆盖）与 Unity（`persistentDataPath` + PuerTS 模块覆盖 + Addressables/HybridCLR 挂载钩子），配套 `fl-framework manifest` 跨端清单打包器。
  - **工程工具链与性能门禁**：内置 `fl-framework` CLI（`sync` 自动识别引擎同步产物、`create` 三端商业工程脚手架、`manifest` 热更打包、`gen-table` 离线导表）与 `npm run bench` 隔离 V8 热路径基准门禁。
  - **UI 系统**：五层语义栈（`Page` / `HUD` / `Popup` / `Overlay` / `Toast`）、`StackNew` 多实例页面栈导航、并发异步加载 `FocusExisting` 合并、跨层 `UIFreezeCoordinator` 冻结会话管理；`VirtualListController` 原生支持单列、多列 Grid、小数世界坐标与 `Float64Array` 二分查找不定高列表。
  - **网络与协议**：同时支持 `WebSocketChannel` 与面向 TCP/KCP 字节流的 `StreamNetChannel`（含位运算 `LengthPrefixedPacketFramer` 与峰值缓冲自动收缩）；统一 `Notify / Request / Response / Push` 四类消息与 `sequence` RPC 语义；`fl-framework/protobuf` 采用 `protobufjs/light` + 纯闭包反射编解码，**0 `eval` / 0 `Function`**，体积缩减至 `74.3 KB` minified。
  - **资源与对象池**：`FLAssetRecord` `O(1)` 引用计数、`FLAssetScope` `O(scopeAssets)` 定向释放、UI/Entity/Audio 全链路归还 `FLAssetHandle` 至引用池。
  - **音频 / 定时器 / 存储 / 红点 / 引导 / 配表**：跨引擎统一内核已全部补齐并经过 200+ 项回归测试覆盖。

### 2.3 多引擎与小游戏适配器层
- `adapter/cocos`：`CocosFrameworkDriver` + `bootstrapCocosFramework`、五层 UI Root + `UICamera`、父节点子序精确同步、`CocosAssetHelper` 节点/派生资源作用域与热更后端。
- `adapter/godot`：`GodotFrameworkDriver` + `bootstrapGodotFramework`、结构化宿主接口（零 `declare module "godot"` 类型污染）、`closeTopmostResponsiveGodotUI` 输入返回关闭、`GodotResourceLoaderAssetBridge` 多线程异步轮询加载、`GodotAssetHelper` 兼容对象池 `remove_child` 的节点级资源作用域。
- `adapter/unity`：`UnityFrameworkDriver` + `bootstrapUnityFramework`、Addressables / Resources 双模式地址解析桥接与释放后端。
- `adapter/minigame`（经由 `fl-framework/minigame` 按需导出，`7.8 KB` minified）：跨微信（`wx`）、抖音（`tt`）、支付宝（`my`）、快游戏（`qg`）统一适配 `RequestTask` HTTP、多实例并发 `SocketTask` WebSocket（含 `Uint8Array` 视图精确切片）、`StorageSync` 作用域清理与 `onShow`/`onHide`/`onMemoryWarning` 自动联动。

### 2.4 发布入口与打包体系
- 5 套构建 Profile：`core`、`cocos`（默认根 `dist/` 镜像）、`godot`、`unity`、`all`。
- 双形态产物：单文件 `.mjs`/`.min.mjs`（引擎直载）+ 模块化 `esm/`（打包器 `bundler` 条件导出 + `/*#__PURE__*/` 极致摇树）。
- 纯净 `.d.ts`：各 Profile 独立生成声明，隔离验证零宿主全局污染。

---

## 3. 三端示例模板与持续集成现状

仓库根目录已配置 CNB 流水线 [.cnb.yml](/E:/project/cocos/workspace/godmud/fl-framework/.cnb.yml)，三端示例工程全部纳入自动化门禁：

1. **Cocos Creator 3.8 模板**：`examples/cocos/cocos-start-template`
   - 门禁：`npm run check:cocos-template`
2. **Godot 4 + GodotJS 商业模板**：`examples/godot/godot-start-template`
   - 构建与门禁：`npm run build:godot-template-js`、`npm run check:godot-template`、`npm run check:godot-commercial`
3. **Unity + PuerTS 启动模板**：`examples/unity/puerts-start-template`
   - 构建与门禁：`npm run build:unity-template-ts`、`npm run check:unity-template`

---

## 4. 下一步重心

框架自身的内核能力、性能优化、严格类型治理、小游戏合规、多端模板与 CI 门禁已形成完整闭环。下一步工作重心正式转向 **真实业务项目（如 `godmud`）的工程落地与协议/配表/玩法流转接入**。
