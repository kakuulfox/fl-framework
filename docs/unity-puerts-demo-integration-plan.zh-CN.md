# Unity + Puerts 示例工程接入 `fl-framework` 最小改造方案

> 创建日期：2026-04-03
> 状态：已确认
> 关联文档：
> - [adapter-real-project-validation-follow-up-spec.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-spec.zh-CN.md)
> - [adapter-real-project-validation-follow-up-plan.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/adapter-real-project-validation-follow-up-plan.zh-CN.md)
> - [adapter/unity/README.md](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/README.md)
> - [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)

## 1. 文档目的

这份文档用于把用户提供的 Unity + Puerts 官方示例工程：

`E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template`

收敛为 `fl-framework` 的第一份 Unity 验证底座，并明确：

- 当前模板工程的真实加载方式
- 为什么现在不能直接写 `import { xxx } from "fl-framework"`
- 两条可行接入路径的取舍
- 推荐的最小改造方案
- 需要改动的文件清单

注意：这份文档是 `TODO-S2` 的接入准备方案，不是最终验证报告。

## 2. 当前工程事实

### 2.1 为什么选 `1_Start_Template`

当前已经确认：

- `projects/1_Start_Template` 是完整 Unity 工程
- 工程目录包含 `Assets`、`Packages`、`ProjectSettings`、`Library` 等标准结构
- 用户已经实际用 Unity 打开过该工程
- 工程内已经带有 Puerts 的 TS 编译与运行链路

因此，它可以作为 Unity 首轮接入验证底座。

但也要明确它的边界：

- 它更接近 `puerts` 官方启动模板
- 它不是成熟业务项目
- 它足够验证 `fl-framework` 的启动、适配器绑定、资源桥接和基础宿主交互
- 它还不能替代后续真实业务项目验证

### 2.2 当前 TS 运行方式

已确认当前模板工程使用：

- `TSBehaviour.cs` 中的 `JsEnv`
- `new DefaultLoader(root)`
- `ExecuteModule<ModuleInit>(ModuleName, "init")`

其中 `root` 指向：

`Assets/Samples/TSBehaviour/Resources`

当前构建脚本 `Puer-Project/build-script/compile-and-move.js` 会：

1. 先把 `Puer-Project/src/*.ts` 编译到 `output`
2. 再把 `output/*.js` 移动到 `Assets/Samples/TSBehaviour/Resources/*.mjs`

这说明当前模板默认假设：

- 运行时模块都在 Unity `Resources` 目录下
- 模块解析优先依赖 `DefaultLoader`
- 现有脚本只处理顶层输出文件，不处理复杂目录镜像

### 2.3 当前 `fl-framework` 包形态

`fl-framework` 仓库当前已经具备 npm 包入口能力：

- 包名：`fl-framework`
- 运行时入口：`dist/fl-framework.mjs`
- 类型入口：`dist/fl-framework.d.ts`

从 TypeScript / npm 角度看，这已经满足“包导入”的基本条件。

问题不在包本身，而在 `1_Start_Template` 当前运行时是否支持裸模块解析。

## 3. 当前技术门槛

### 3.1 `puerts` 运行时能力与模板现状不是一回事

已确认 `puerts` 运行时本身提供：

- `IResolvableLoader`
- `Resolve(specifier, referrer)` 扩展点

也就是说，`puerts` 理论上可以支持：

- `node_modules`
- 裸模块名
- 自定义模块映射

但是 `1_Start_Template` 当前并没有启用这套能力。

当前模板实际使用的是：

- `DefaultLoader`
- `Resources` 目录直接查找

而 `DefaultLoader` 不负责：

- `node_modules` 解析
- npm `exports` 解析
- 裸模块名到资源文件的映射

### 3.2 为什么现在不能直接写 `import { xxx } from "fl-framework"`

如果项目侧直接写：

```ts
import { FLFrameworkLaunch } from "fl-framework";
```

TypeScript 编译后会保留 `"fl-framework"` 这个模块说明符。

但运行时当前仍是 `DefaultLoader`，它不会自动去做：

- `node_modules/fl-framework`
- `package.json exports`
- `dist/fl-framework.mjs`

这些解析动作。

因此当前状态下直接使用裸模块名，运行时大概率会报模块不存在。

结论：

- `puerts` 有能力支持
- 但 `1_Start_Template` 当前模板没有把这能力接起来
- 所以当前不能把“运行时支持裸模块导入”当作既成事实

## 4. 两条接入路径

### 4.1 路径 A：为 `puerts` 补 `IResolvableLoader`，直接支持 `import { xxx } from "fl-framework"`

#### 方案说明

在 Unity 工程侧新增自定义 loader，代替当前的 `DefaultLoader(root)`，让它支持：

- 裸模块名 `fl-framework`
- 相对路径模块
- 后续可能的其它 npm 包

#### 优点

- 最终项目使用姿势最接近目标形态
- 可以直接验证 `import { xxx } from "fl-framework"` 的最终体验
- 后续如果 Unity 项目长期以 npm 风格组织 TS 代码，会更顺

#### 风险

- 需要额外编写和验证 C# loader
- 需要处理 `specifier -> Unity 可读文件路径` 的完整映射
- 需要明确 `Resources`、磁盘文件、调试路径三者关系
- 这一步的技术不确定性高于基础接入
- 一旦 loader 设计欠稳，会把“框架验证问题”和“宿主模块系统问题”混在一起

#### 适用场景

- 准备把该模板继续演进成长期可复用的 Unity TS 工程底座
- 接受先花一轮时间做宿主模块系统治理

### 4.2 路径 B：先镜像 `fl-framework` 运行时产物，项目入口用相对路径导入

#### 方案说明

保持当前 `DefaultLoader + Resources` 模式不变，只做最小改造：

1. 把 `fl-framework` 的运行时产物镜像到 Unity 可加载目录
2. 把类型文件同步到 `Puer-Project/src/vendor`
3. 项目入口暂时通过相对路径导入框架运行时
4. 先完成 `bootstrap / update / shutdown / asset bridge` 验证

示例导入形态：

```ts
import { bootstrapUnityFramework, updateUnityFramework } from "./vendor/fl-framework";
```

#### 优点

- 对当前模板侵入最小
- 不需要先解决 `puerts` 的裸模块解析
- 更容易快速进入 `TODO-S2` 的功能验证阶段
- 失败面更集中，便于区分“框架问题”还是“宿主加载问题”

#### 风险

- 与最终“项目组直接写 `import { xxx } from "fl-framework"`”的目标形态不完全一致
- 需要额外维护一份本地镜像的运行时文件
- 后续如果要升级到正式包导入，仍需做 loader 或构建治理

#### 适用场景

- 当前目标是先把 Unity 首轮验证跑通
- 优先降低不确定性
- 允许先完成验证、再升级导入体验

## 5. 推荐结论

### 5.1 当前推荐路径

当前推荐先走 `路径 B`。

### 5.2 推荐原因

原因很直接：

1. 当前最需要的是尽快把 Unity 验证从“readiness”推进到“可执行接入”
2. `1_Start_Template` 真实运行方式仍是 `DefaultLoader + Resources`
3. 直接切到 `IResolvableLoader` 会把宿主模块系统改造也拉进这轮验证，风险偏高
4. 先用镜像运行时产物的方式，可以把关注点集中在：
   - `FLFrameworkLaunch`
   - `bindUnityFrameworkAdapters`
   - `UnityAssetHelper`
   - `bootstrap / update / shutdown`
   - 最小资源桥接

所以更稳的节奏是：

- 第一步：先用路径 B 跑通首轮接入
- 第二步：验证稳定后，再评估是否升级到路径 A，把 Unity 示例工程也收敛到裸模块导入

这也是更符合当前 follow-up 目标的做法。

## 6. 最小接入目标边界

这轮接入建议只覆盖以下内容：

- `fl-framework` 运行时成功加载
- 能成功执行 `bootstrapUnityFramework`
- `bindUnityFrameworkAdapters` 能正常安装 Unity 适配器
- `updateUnityFramework` 能在宿主 `Update` 中驱动
- `shutdownUnityFramework` 能正确收口
- 能完成最小资源桥接验证
- 能输出首轮 Unity 验证报告所需证据

这轮先不追求一次性打满：

- 完整 UI 业务流
- 完整 Entity 业务流
- 生产级 Addressables 桥接
- 完整网络协议联调
- 裸模块名 `fl-framework` 正式运行时支持

## 7. 推荐实施方式

### 7.1 运行时文件组织

建议在 `Puer-Project/src/vendor` 维护一份镜像目录：

- `src/vendor/fl-framework.mjs`
- `src/vendor/fl-framework.d.ts`

其中：

- `.mjs` 来自 `fl-framework/dist/fl-framework.mjs`
- `.d.ts` 来自 `fl-framework/dist/fl-framework.d.ts`

这样可以同时满足：

- TS 编译期类型可见
- Unity 运行时可通过镜像后的 `.mjs` 加载

### 7.2 项目入口文件

建议新增一个最小框架入口，例如：

- `Puer-Project/src/framework-entry.ts`

它负责：

- 导入镜像后的 `fl-framework`
- 创建最小 `UnityFrameworkHost`
- 调用 `bootstrapUnityFramework`
- 把 `start/update/destroy` 等宿主生命周期挂回 `TSBehaviour`

不要直接在示例里的 `rotate.ts` 上持续堆逻辑。`rotate.ts` 更适合作为原模板示例保留。

### 7.3 构建脚本要求

当前 `compile-and-move.js` 只处理 `output/*.js` 顶层文件，不够支撑后续目录化接入。

建议最小改造为：

1. 支持递归搬运 `output` 目录
2. 支持同步 `src/vendor/fl-framework.mjs`
3. 保留 `.mjs` 后缀
4. 保持 `Resources` 下的相对目录结构

这样后续无论是：

- `framework-entry.mjs`
- `vendor/fl-framework.mjs`
- 更多分层入口

都能稳定运行。

## 8. 需要改动的文件清单

以下是本轮推荐的最小改动文件集合。

### 8.1 Unity 示例工程内

#### 必改

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\tsconfig.json`
  - 把入口从单一 `rotate.ts` 调整为新的框架入口文件
  - 允许后续扩展更多 `src` 文件

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\build-script\compile-and-move.js`
  - 改为递归同步输出目录
  - 增加 `fl-framework` 运行时文件镜像逻辑

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\src\framework-entry.ts`
  - 新增
  - 作为首个 `fl-framework` 启动入口

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\src\vendor\fl-framework.mjs`
  - 新增
  - 由脚本从 `fl-framework/dist/fl-framework.mjs` 同步生成

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\src\vendor\fl-framework.d.ts`
  - 新增
  - 由脚本从 `fl-framework/dist/fl-framework.d.ts` 同步生成

#### 视场景决定

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Assets\Samples\TSBehaviour\TSBehaviour.cs`
  - 如果直接在场景里改 `ModuleName` 即可，不一定要改代码
  - 如果想把默认入口固定为 `framework-entry`，则需要改

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Puer-Project\package.json`
  - 可增加同步脚本命令，例如构建前同步 `fl-framework` 产物
  - 不是必须，但建议加，方便后续稳定重复执行

- `E:\project\uni\puerts_unity_demo-master\puerts_unity_demo-master\projects\1_Start_Template\Assets\Samples\Editor\01_WrapperGenerate\PuertsConfig.cs`
  - 只有在新增 C# 宿主桥类型、且需要 Puerts 生成 typings / wrapper 时才需要调整

### 8.2 `fl-framework` 仓库内参考文件

本轮主要参考，不建议直接改动：

- [framework-entry.ts](/E:/project/cocos/workspace/godmud/fl-framework/templates/engine-bootstrap/unity/framework-entry.ts)
- [README.md](/E:/project/cocos/workspace/godmud/fl-framework/adapter/unity/README.md)
- [fl-framework.unity.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entries/fl-framework.unity.ts)

## 9. 不推荐的做法

当前不推荐以下做法：

### 9.1 直接假设 `DefaultLoader` 能解析 npm 包

这是当前最容易误判的点。现状不是“不确定”，而是“当前模板没有接上这层能力”。

### 9.2 直接把完整业务验证堆进官方模板示例

首轮接入应该只做最小闭环，不要在模板工程里一次性塞入：

- 大量业务 UI
- 复杂资源系统
- 完整网络协议

否则很难判断问题来自框架、桥接层，还是项目逻辑本身。

### 9.3 现在就把路径 A 和路径 B 一起做

两套方案同时推进会把问题面放大。当前更适合先完成路径 B，再评估是否升级到路径 A。

## 10. 下一步建议

如果继续推进实现，建议按这个顺序：

1. 在 Unity 示例工程里落地路径 B 的最小改造
2. 先跑通 `bootstrap / update / shutdown`
3. 再补最小资产加载桥接
4. 输出首轮 Unity 验证报告
5. 最后再决定是否单独开一份 spec / plan，收敛 `IResolvableLoader + 裸模块导入`

## 11. 一句话结论

`1_Start_Template` 现在可以作为 Unity 首轮验证底座，但当前模板并不能直接运行 `import { xxx } from "fl-framework"`；更稳妥的方案是先镜像 `fl-framework` 运行时产物，通过相对路径完成最小接入，再把裸模块导入作为下一阶段治理项。
