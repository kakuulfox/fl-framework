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

### 3.3 Unity 适配层公开入口
项目侧可稳定使用：
- `bindUnityFrameworkAdapters`
- `UnityAssetHelper`
- `UnityAssetReleaseBackend`
- `UnityUICtrlHelper`
- `UnityUIGroupHelper`
- `UnityEntityHelper`
- `UnityEntityGroupHelper`
- `UnityNetworkChannelHelper`
- `createUnityNetworkChannel`
- 聚合命名空间 `unityAdapter`

说明：
- 这些入口代表“可接入能力面”
- 不代表项目侧可以跳过 bridge / resolver / socket lifecycle 实现

### 3.4 Godot 适配层公开入口
项目侧可稳定使用：
- `bindGodotFrameworkAdapters`
- `GodotAssetHelper`
- `GodotAssetReleaseBackend`
- `GodotUICtrlHelper`
- `GodotUIGroupHelper`
- `GodotEntityHelper`
- `GodotEntityGroupHelper`
- `GodotNetworkChannelHelper`
- `createGodotNetworkChannel`
- 聚合命名空间 `godotAdapter`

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
Unity / Godot 当前使用的是“绑定现有 helper”的装配语义：
- `bindUnityFrameworkAdapters(options)`
- `bindGodotFrameworkAdapters(options)`

适合：
- 项目侧自行实现宿主 bridge / resolver / helper
- 框架只负责把这些 helper 绑定到统一模块入口上

当前结论：
- 三者语义不同，但都属于稳定公开入口
- 后续收口重点是把“文档和使用预期”说清楚，而不是强行把三者改成完全相同的函数形态

## 6. 推荐导入示例

### 6.1 业务常用
```ts
import { FLFrameworkLaunch, asset, ui, Entity, net } from "fl-framework";
```

### 6.2 Cocos
```ts
import { bootstrapCocosFramework, CocosFrameworkDriver, cocosAdapter } from "fl-framework";
```

### 6.3 Unity
```ts
import { bindUnityFrameworkAdapters, unityAdapter } from "fl-framework";
```

### 6.4 Godot
```ts
import { bindGodotFrameworkAdapters, godotAdapter } from "fl-framework";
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
