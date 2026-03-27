# 跨引擎资源寻址统一方案

## 目标
业务层只使用统一语义：
- `bundleName`
- `assetName`

适配层负责把统一语义映射成各引擎的真实资源地址，业务层不直接感知 Cocos、Unity、Godot 的资源组织差异。

## 核心抽象
核心抽象位于 `adapter/common/asset-address-resolver.ts`。

主要接口：
- `IAssetAddressResolver`：输入 `bundleName + assetName + operation`，输出统一地址结果。
- `ResolvedAssetAddress`：包含 `packageName`、`assetPath`、`logicalAddress`、`cacheKey` 等标准字段。
- `LogicalAssetAddressResolver`：默认实现，生成 `logicalAddress = packageName/assetPath`。

## 各引擎差异如何收敛
### Cocos
- 默认映射：
  - `bundleName -> Cocos bundleName`
  - `assetName -> bundle.load(assetPath)`
- 对应实现：
  - `CocosAssetAddressResolver`
  - `CocosAssetHelper({ addressResolver })`

### Unity
- 默认映射：
  - `logicalAddress -> Addressables key` 或项目自定义地址键
- 通过 `UnityAssetBridge` 对接 Addressables、AssetBundle 或 Resources。
- 对应实现：
  - `UnityAssetAddressResolver`
  - `UnityAssetHelper({ bridge, addressResolver })`

### Godot
- 默认映射：
  - `logicalAddress -> resourceKey`
- 通过 `GodotAssetBridge` 对接 `res://...` 路径或项目资源表。
- 对应实现：
  - `GodotAssetAddressResolver`
  - `GodotAssetHelper({ bridge, addressResolver })`

## 推荐落地规则
1. 业务层只传统一语义参数，不直接拼接引擎路径。
2. 项目组在适配层实现各自的 `addressResolver`，处理命名规范、目录规则、版本策略。
3. 引擎真实加载逻辑放在 `bridge` 或具体 helper 内部，避免泄漏到业务层。
4. 统一使用 `cacheKey(packageName_assetPath)` 做缓存隔离，避免跨 bundle 资源名冲突。
5. 对于“默认包”概念不一致的引擎，统一在解析器内收敛，不在业务层做条件分支。

## 示例：Unity 自定义解析器
```ts
import { UnityAssetAddressResolver } from "../adapter/unity";

export class GameUnityResolver implements UnityAssetAddressResolver {
    resolve(request) {
        const packageName = request.bundleName || "default";
        const assetPath = request.assetName.replace(/\\/g, "/");
        const logicalAddress = `${packageName}/${assetPath}`;
        return {
            packageName,
            assetPath,
            logicalAddress,
            cacheKey: `${packageName}_${assetPath}`,
            sourceBundleName: request.bundleName,
            sourceAssetName: request.assetName,
            operation: request.operation,
            addressKey: `game:${logicalAddress}`
        };
    }
}
```

## 结论
`bundleName + assetName` 可以作为跨引擎统一输入语义。
引擎差异不在业务层解决，而是在适配层通过 `resolver / bridge / helper` 吸收。
