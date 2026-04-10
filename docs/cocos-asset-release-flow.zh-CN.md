# Cocos 资源释放当前流程说明
> 更新时间：2026-04-08
> 适用对象：框架维护者、Cocos 项目接入方、业务开发

## 1. 先看结论
当前框架已经具备和旧项目 `fl-asset-auto-release-com` 同类目标的自动引用追踪与自动释放能力，但实现模型已经从“组件本地记账”升级为“`scope + lease + backend` 统一托管”。

可以直接这样理解：
- 旧方案：组件记录资源列表，节点销毁时逐个减引用
- 当前方案：`FLAssetModule` 统一记录“哪个 scope 正在持有哪个资源”，scope 释放时统一回收 ownership，最后由 Cocos backend 映射到 `addRef/decRef`

因此，从项目组的使用体验来说：
- UI、Entity、节点动态资源已经可以做到“跟生命周期自动减引用”
- 不再建议业务层自己零散手写 `addRef/decRef`
- 只有进入框架 ownership 体系的资源，才会被自动释放

## 2. 和旧项目 `fl-asset-auto-release-com` 的对应关系
你之前 Cocos 项目的核心语义是：
- 界面预制体加载成功
- 界面上动态加载的图片、图集、Prefab 等资源，被挂到 `fl-asset-auto-release-com`
- 界面销毁时，组件统一把记录过的资源减引用
- 引用归零后，触发自动释放

当前框架里的对应关系如下：

| 旧项目概念 | 当前框架概念 |
| --- | --- |
| `fl-asset-auto-release-com` 组件记录资源 | `FLAssetModule` 统一维护 `AssetRecord / AssetScope / AssetLease` |
| 一个界面节点持有哪些动态资源 | 一个 `scope` 持有哪些资源 |
| 组件缓存资源列表 | `scope -> asset ownership` 关系 |
| 界面销毁时统一 release | `scope.dispose()` 时统一 release |
| 最终走 Cocos 引用计数 | `CocosAssetReleaseBackend` 调 `addRef/decRef` |

当前的 [cocos-asset-scope-component.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-scope-component.ts) 可以理解成旧组件思路的兼容外观层，但真实记账中心已经不在组件本身，而是在 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts)。

## 3. 核心对象
### 3.1 AssetRecord
资源总账。

负责记录：
- 资源 key
- 当前资源对象
- `refCount`
- 被哪些 scope 持有
- 是否已经映射到底层 backend retain
- 所属 bundle

### 3.2 AssetScope
一组 ownership 的容器。

常见 scope：
- 节点 scope
- UI instance scope
- UI session scope
- Entity instance scope
- Entity session scope
- 运行时临时 scope

`scope.dispose()` 的语义不是“直接清缓存”，而是“释放这个 scope 名下所有 ownership”。

### 3.3 AssetLease
一次具体的持有关系句柄。

它表达的是：
- 某个资源现在被某个 scope 持有
- 这份持有关系可以显式释放

### 3.4 CocosAssetReleaseBackend
把逻辑 ownership 映射到 Cocos 引用计数。

主要做两件事：
- retain 时调用 `addRef()`
- release 时调用 `decRef()`

相关实现见 [cocos-asset-release-backend.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-release-backend.ts#L54)。

## 4. 总体流程
### 4.1 第一阶段：加载
资源通过 `FLAssetModule.loadAssetAsync/loadPrefabAsync/loadBundleAsync` 或 helper 变体加载到框架中。

这一阶段只代表：
- 资源已加载成功
- 资源已进入框架缓存/记录表

这一阶段不代表：
- 业务正在长期持有它
- 某个节点/UI/Entity 已经对它建立 ownership

也就是说，`load` 和 `retain` 在当前框架里是两件事。

### 4.2 第二阶段：建立 ownership
当资源需要跟随某个生命周期自动管理时，框架会调用：

```ts
assetModule.retainLoadedAsset(assetOrKey, scope);
```

这一步会：
- 找到对应 `AssetRecord`
- 给该 record 增加一个 owner scope
- 创建并返回一份 `AssetLease`
- 如有必要，把逻辑 retain 映射到底层 `addRef`

相关代码见 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts#L359)。

### 4.3 第三阶段：生命周期结束，释放 scope
当宿主节点或业务对象生命周期结束时，框架会调用：

```ts
scope.dispose();
```

或者：

```ts
assetModule.disposeAssetScope(scope);
```

这一步会：
- 遍历该 scope 持有的全部资源
- 逐个减少 ownership
- 释放追踪中的 lease
- 当资源逻辑引用归零时，决定是否立刻 `decRef` 或进入 idle

相关代码见 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts#L316)。

## 5. 节点动态资源流程
这是和你旧项目最接近的一段。

### 5.1 节点绑定 scope
调用 `CocosAssetHelper.bindNodeAssetScope(node)` 时，会为该节点创建或获取一个专属 `node scope`。

相关代码见 [cocos-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-helper.ts#L248)。

### 5.2 动态资源绑定到节点
调用：

```ts
assignAssetToNode(assetOrKey, node, options)
assignRenderAsset(assetOrKey, node, options)
```

时，会执行：
- 先查当前 `slot` 上有没有旧 lease
- 如果有，先释放旧 lease
- 再把新资源 `retainLoadedAsset` 到节点 scope
- 把新 lease 记录到节点绑定表里

相关代码见：
- [cocos-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-helper.ts#L233)
- [cocos-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-helper.ts#L258)

### 5.3 节点销毁时自动释放
`CocosAssetHelper` 会给节点绑定销毁回调。

节点销毁时会自动执行：

```ts
disposeNodeAssetScope(node)
```

这一步会：
- 释放节点各个 slot 上记录的 lease
- 销毁节点 owned scope
- 触发资源 ownership 归还

相关代码见：
- [cocos-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-helper.ts#L268)
- [cocos-asset-helper.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-helper.ts#L690)

### 5.4 对应时序图
```mermaid
sequenceDiagram
    participant Biz as 业务代码
    participant Helper as CocosAssetHelper
    participant Scope as NodeScope
    participant Asset as FLAssetModule
    participant Backend as CocosBackend

    Biz->>Helper: assignRenderAsset(spriteFrame, node)
    Helper->>Helper: release old slot lease
    Helper->>Helper: bindNodeAssetScope(node)
    Helper->>Asset: retainLoadedAsset(asset, scope)
    Asset->>Asset: AssetRecord.retain(scopeId)
    alt 首次从 0 -> 1 持有
        Asset->>Backend: retainAsset(asset)
        Backend->>Backend: addRef()
    end
    Asset-->>Helper: lease
    Helper-->>Biz: lease

    Note over Helper: 节点销毁
    Helper->>Helper: disposeNodeAssetScope(node)
    Helper->>Asset: release lease / dispose scope
    Asset->>Asset: AssetRecord.release(scopeId)
    alt 最后一个 owner 释放
        Asset->>Backend: releaseAsset(asset)
        Backend->>Backend: decRef()
    end
```

## 6. `CocosAssetScopeComponent` 现在的角色
如果项目习惯继续沿用组件方式，现在可以用 [cocos-asset-scope-component.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/asset/cocos-asset-scope-component.ts)。

它对外提供的语义和旧项目比较接近：
- `assetScope`：拿当前节点 scope
- `cacheAsset()`：兼容旧项目“缓存一个资源”的习惯
- `assignAsset()`：把资源绑定到当前节点 scope
- `assignRenderAsset()`：把资源绑定到当前节点渲染目标
- `disposeScope()`：手动释放当前节点 scope
- `onDestroy()`：节点销毁时自动 dispose

所以你可以把它理解成：
- 旧项目 `fl-asset-auto-release-com` 的升级兼容版
- 但底层记账逻辑已经迁到了 `FLAssetModule`

## 7. UI 资源释放流程
### 7.1 UI prefab 资源
UI 资源加载成功后，`UIModule` 会创建一个 `ui-instance:*` scope，并把 prefab 本体 retain 进去。

相关代码见 [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts#L647)。

这代表：
- 这份 prefab 资源跟随 UI 实例对象生存
- 不会因为一次 show/hide 就立刻丢失实例级 ownership

### 7.2 UI 会话资源
当 UI 真正打开时，`UIModule.internalOpenUICtrl()` 会再创建一个 `ui-session:*` scope。

相关代码见 [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts#L732)。

这代表：
- 这次 UI 打开期间动态绑定的资源，可以挂到 session scope
- 当 UI 关闭时，session scope 会优先释放

### 7.3 UI 关闭
UI 关闭时会调用：

```ts
disposeUICtrlSessionScope(uiCtrl)
```

相关代码见 [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts#L549) 和 [ui-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/ui/ui-module.ts#L882)。

因此，UI 上通过节点绑定、session scope 挂载的动态资源，在正常关闭路径上不需要业务手动 release。

### 7.4 对应时序图
```mermaid
sequenceDiagram
    participant UIModule as UIModule
    participant Asset as FLAssetModule
    participant InstanceScope as UIInstanceScope
    participant SessionScope as UISessionScope
    participant Backend as CocosBackend

    UIModule->>Asset: loadPrefabAsync(bundle, prefab)
    UIModule->>Asset: createAssetScope(ui-instance:*)
    UIModule->>Asset: retainLoadedAsset(prefab, instanceScope)
    Asset->>Backend: retainAsset(prefab)
    Backend->>Backend: addRef()

    UIModule->>Asset: createAssetScope(ui-session:*)
    Note over SessionScope: 会话期间动态资源继续绑定到 session 或 node scope

    Note over UIModule: closeUICtrl()
    UIModule->>Asset: disposeUICtrlSessionScope()
    Note over Asset: session scope 下 ownership 统一释放
```

## 8. Entity 资源释放流程
Entity 和 UI 同一个设计。

### 8.1 instance scope
实体 prefab 加载成功后，会创建 `entity-instance:*` scope，并 retain prefab 资源。

相关代码见 [entity-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entity/entity-module.ts#L630)。

### 8.2 session scope
实体 show 时，会创建 `entity-session:*` scope。

相关代码见 [entity-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entity/entity-module.ts#L519)。

### 8.3 hide 时释放
实体 hide 时会调用：

```ts
disposeEntitySessionScope(entity)
```

相关代码见 [entity-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entity/entity-module.ts#L582) 和 [entity-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/entity/entity-module.ts#L789)。

## 9. 远程图片和派生资源
当前框架还支持 remote 派生资源 ownership 管理。

典型场景是：
- 先加载远程 `ImageAsset`
- 再派生出 `SpriteFrame`
- 最终把 `SpriteFrame` 绑定到节点

这时框架不会只记最终 `SpriteFrame`，而是会把父子依赖也纳入 ownership 关系中。这样释放 `SpriteFrame` 时，相关派生依赖也能跟着收口。

这部分比旧项目“组件只记最终资源对象”更完整。

## 10. 真正触发 `decRef` 的时机
当前不是每次 `release` 都立刻强制 `decRef`。

而是分两种模式：

### 10.1 立即释放模式
当 `assetIdleReleaseSeconds <= 0` 时：
- 最后一个 owner 释放
- 直接执行 backend `releaseAsset`
- Cocos 侧立刻 `decRef()`

相关代码见 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts#L743)。

### 10.2 idle 窗口模式
当 `assetIdleReleaseSeconds > 0` 时：
- 资源 ownership 虽然归零
- 但资源先进入 idle
- 等 `sweepIdleAssets()` 检查到超出空闲窗口后，再真正 `decRef`

相关代码见 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts#L984)。

这套设计的意义是：
- 避免频繁开关界面造成资源抖动
- 给常用动态资源留一个短暂复用窗口

## 11. bundle 当前流程
bundle 也有自己的释放策略：
- `Persistent`
- `IdleUnload`
- `ManualOnly`

普通 bundle 默认是 `IdleUnload`，`resources` 默认固定为 `Persistent`。

相关代码见 [fl-asset-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/asset/fl-asset-module.ts#L1076)。

bundle 真正释放前，还会检查：
- 当前是否还有活跃非 bundle 资源
- 策略是否允许释放
- 是否在 idle 时间窗口外

因此 bundle 卸载比单资源释放更保守。

## 12. 当前已经做到什么
如果项目按当前推荐方式接入，已经可以做到：
- UI prefab 实例跟随 instance scope 管理
- UI 打开期间动态资源跟随 session/node scope 管理
- Entity prefab 和 show/hide 生命周期自动管理
- 节点动态图片、动态图集、动态 prefab 绑定后自动跟随节点释放
- `CocosAssetScopeComponent` 保留旧项目组件用法习惯
- 最终释放映射到 Cocos `addRef/decRef`

## 13. 当前的边界
下面这句要特别明确。

只有进入框架 ownership 体系的资源，才会自动释放。

也就是资源至少要满足以下之一：
- 通过 `FLAssetModule` 加载，并被 `retainLoadedAsset` 进入某个 scope
- 通过 `assignAssetToNode/assignRenderAsset` 绑定到节点
- 通过 `CocosAssetScopeComponent.cacheAsset/assignAsset/assignRenderAsset` 纳管
- 通过 UI / Entity 模块的 instance/session 生命周期纳管

如果项目侧完全绕开框架：
- 自己直接 `resources.load`
- 自己直接 `assetManager.loadRemote`
- 自己把资源挂到节点
- 不把 ownership 回写给框架

那么框架不会知道这份引用关系，也不会自动帮你释放。

## 14. 给项目组的落地建议
### 14.1 推荐做法
- 普通静态 prefab：交给 UI / Entity 模块管理
- 节点上的动态图片、远程图、运行时 SpriteFrame：统一走 `assignRenderAsset`
- 需要兼容旧项目组件习惯的节点：挂 `CocosAssetScopeComponent`
- 项目排查资源泄漏时，统一看 `asset diagnostics`

### 14.2 不推荐做法
- 项目层自己混用零散 `addRef/decRef`
- 自己维护一套和框架平行的资源引用表
- 业务层直接写死 Cocos 特有释放逻辑

## 15. 一句话总结
当前框架的资源释放流程，本质上已经实现了你旧项目 `fl-asset-auto-release-com` 的目标，而且范围更广：

不是“某个组件自己记住资源，然后销毁时 release”，而是“框架统一记住谁在持有资源，节点/UI/Entity 只是 ownership 的宿主，生命周期结束时统一归还，最终再安全映射到底层 Cocos 引用计数”。
