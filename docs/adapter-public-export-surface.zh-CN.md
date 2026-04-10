# 适配器公开导出面约束

> 更新时间：2026-03-31
> 关联计划：`docs/runtime-validation-and-adapter-convergence-plan.zh-CN.md`
> 目标任务：`TODO-C2`

## 1. 文档目的

这份文档用于明确：
- 项目侧应该从哪里导入
- 哪些适配器入口属于稳定公开 API
- 哪些能力属于内部桥接实现，不建议项目侧直接依赖

## 2. 导出总原则

### 2.1 项目侧只认单入口
正式项目推荐方式始终是：

```ts
import { xxx } from "fl-framework";
```

项目侧不应依赖：
- `src/**`
- `adapter/**`
- 仓库内部相对路径

### 2.2 profile 是构建概念，不是业务层深路径概念
当前仓库有多个入口：
- `src/fl-framework.ts`
- `src/entries/fl-framework.core.ts`
- `src/entries/fl-framework.cocos.ts`
- `src/entries/fl-framework.unity.ts`
- `src/entries/fl-framework.godot.ts`
- `src/entries/fl-framework.all.ts`

它们用于不同构建 profile，不要求项目组直接去深路径切换导入。

### 2.3 适配器对外暴露的是“能力入口”，不是“内部实现细节”
对项目有价值的内容应通过根入口导出；
纯内部桥接细节即使在仓库内有导出，也不建议作为项目长期依赖契约。

### 2.4 适配器聚合命名空间使用显式白名单
`cocosAdapter`、`unityAdapter`、`godotAdapter` 应保持同一治理风格：
- 使用显式列举的 facade
- 不使用 `...module` 式批量展开作为长期公开契约
- 新增公开能力时必须同步补回归测试

这样做的目的不是减少能力，而是避免某个内部文件新增 runtime 导出后，被无意间自动暴露给项目侧。

补充约束：
- `cocosAdapter` 这类聚合对象只适合承载“可直接调用”的函数型桥接能力
- 不应作为基类继承入口或类实例化入口
- 业务侧如果需要 `extends` / `new`，应直接从根入口导入对应类

## 3. 当前稳定公开入口

### 3.1 核心层公开入口
项目侧可稳定使用：
- `FLFrameworkLaunch`
- `asset`
- `ui`
- `Entity`
- `net`
- `http`
- `procedure`
- `task`
- `objectPool`
- `fsm`
- `localization`
- `mvvm`
- `helper`

### 3.2 Cocos 适配层公开入口
项目侧可稳定使用：
- `bootstrapCocosFramework`
- `LogicalAssetAddressResolver`
- `CocosFrameworkDriver`
- `CocosAssetHelper`
- `CocosAssetReleaseBackend`
- `CocosAssetScopeComponent`
- `CocosUICtrlHelper`
- `CocosUIGroupHelper`
- `CocosEntityHelper`
- `CocosEntityGroupHelper`
- `CocosNetworkChannelHelper`
- `JsonNetworkCodec`
- 聚合命名空间 `cocosAdapter`

其中：
- `CocosFrameworkDriver / CocosUICtrl / CocosEntity / CocosAssetScopeComponent` 推荐直接导入使用
- `cocosAdapter` 仅推荐用于 `bootstrapCocosFramework`、遮罩辅助、返回键关闭扫描等函数型能力

### 3.3 Unity 适配层公开入口
项目侧可稳定使用：
- `bindUnityFrameworkAdapters`
- `bootstrapUnityFramework`
- `createUnityNetworkChannel`
- `LogicalAssetAddressResolver`
- `DefaultUnityAssetAddressResolver`
- `UnityAssetHelper`
- `UnityAssetReleaseBackend`
- `UnityUICtrlHelper`
- `UnityUIGroupHelper`
- `UnityEntityHelper`
- `UnityEntityGroupHelper`
- `UnityNetworkChannelHelper`
- 聚合命名空间 `unityAdapter`

说明：
- 这些入口代表“可接入能力面”
- 不代表项目侧可以跳过 bridge / resolver / socket lifecycle 实现
- `UnityFrameworkDriver / UnityUICtrl / UnityEntity / UnityJsonNetworkCodec` 这类构造器或类入口应直接从根入口导入
- `unityAdapter` 仅用于 `bind / bootstrap / createNetworkChannel` 这类函数型能力

### 3.4 Godot 适配层公开入口
项目侧可稳定使用：
- `bindGodotFrameworkAdapters`
- `bootstrapGodotFramework`
- `createGodotNetworkChannel`
- `LogicalAssetAddressResolver`
- `DefaultGodotAssetAddressResolver`
- `GodotAssetHelper`
- `GodotAssetReleaseBackend`
- `GodotUICtrlHelper`
- `GodotUIGroupHelper`
- `GodotEntityHelper`
- `GodotEntityGroupHelper`
- `GodotNetworkChannelHelper`
- 聚合命名空间 `godotAdapter`

说明：
- `GodotFrameworkDriver / GodotUICtrl / GodotEntity / GodotJsonNetworkCodec` 这类构造器或类入口应直接从根入口导入
- `godotAdapter` 仅用于 `bind / bootstrap / createNetworkChannel` 这类函数型能力

## 4. 当前不建议项目侧直接依赖的内容

以下内容虽然存在于仓库内，但不建议作为项目长期依赖契约：
- 深路径源码导入
- 仅为仓库内部实现服务的桥接类型细节
- 适配器内部某个 helper 的私有拼装顺序
- 直接依赖某个 profile 入口文件路径

判断原则：
- 如果一个能力已经通过根入口可拿到，就不要再依赖内部路径
- 如果一个类型的职责明显是“宿主桥接细节”，优先在项目内部实现自己的包装层

## 5. bootstrap 语义约束

### 5.1 Cocos
Cocos 使用的是“一键完成装配”的 bootstrap 语义：
- `bootstrapCocosFramework(options)`

适合：
- 框架直接管理模块装配
- 项目按约定提供 root、registry、codec、resolver

### 5.2 Unity / Godot
Unity / Godot 当前同时支持两种装配语义：
- 轻量绑定：
  - `bindUnityFrameworkAdapters(options)`
  - `bindGodotFrameworkAdapters(options)`
- 完整 bootstrap：
  - `bootstrapUnityFramework(options)`
  - `bootstrapGodotFramework(options)`

适合：
- 项目侧已有自己的分组 / 生命周期接入时，继续使用 `bind*`
- 新项目希望一次完成 helper 绑定、默认分组创建和可选网络通道创建时，使用 `bootstrap*Framework`

当前结论：
- 三者已经都具备“完整启动入口”能力
- `bind*` 保留为兼容入口，不应删除

## 6. 推荐导入示例

### 6.1 业务常用
```ts
import { FLFrameworkLaunch, asset, ui, Entity, net } from "fl-framework";
```

### 6.2 Cocos
```ts
import {
  bootstrapCocosFramework,
  CocosFrameworkDriver,
  closeTopmostResponsiveCocosUI,
  ensureMaskNode
} from "fl-framework";
```

### 6.3 Unity
```ts
import {
  bindUnityFrameworkAdapters,
  bootstrapUnityFramework,
  createUnityNetworkChannel,
  UnityFrameworkDriver
} from "fl-framework";
```

### 6.4 Godot
```ts
import {
  bindGodotFrameworkAdapters,
  bootstrapGodotFramework,
  createGodotNetworkChannel,
  GodotFrameworkDriver
} from "fl-framework";
```

## 7. 后续治理原则

后续如果新增适配器公开能力，建议先经过以下判断：
1. 这个能力是否真的对项目侧有价值
2. 是否已经能通过已有公开命名空间获取
3. 是否属于宿主私有桥接细节
4. 是否需要回归测试保护导出面
5. 是否需要同步更新 `project-usage-guide` 与 `framework-handoff`

## 8. 结论

当前导出面已经能支撑“项目只依赖单入口”的目标。下一步重点是持续治理公开 API 白名单，而不是把所有内部实现细节都暴露给项目侧。
