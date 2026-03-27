# Localization 拼写兼容说明

## 背景

`localization` 模块历史上同时存在两个入口：

- `i-localization-module`
- `i-locallization-module`

其中：

- `i-localization-module` 是正确拼写
- `i-locallization-module` 是历史兼容拼写

## 当前策略

当前仓库继续同时导出这两个入口，以避免破坏已有项目。

但从现在开始，统一约定：

- 新代码一律使用 `i-localization-module`
- `i-locallization-module` 仅作为兼容保留别名

## 兼容实现方式

当前兼容文件：

- [i-locallization-module.ts](/E:/project/cocos/workspace/godmud/fl-framework/src/localization/i-locallization-module.ts)

它只做一件事：

- 重新导出 `i-localization-module`

同时文档中已明确标记：

- 这是旧拼写兼容入口
- 不建议新代码继续使用

## 为什么不立即删除

原因很简单：

- 旧项目可能已经依赖这个错误拼写
- 立即删除会造成不必要的升级成本
- 这个别名本身几乎没有维护成本

## 后续建议

建议分两步走：

1. 当前阶段继续保留兼容别名
2. 等收集到真实项目迁移情况后，再评估是否在未来主版本中移除

## 新代码建议

推荐：

```ts
import { localization } from "fl-framework";
// localization.ILocalizationModule
```

或者：

```ts
import type { ILocalizationModule } from "fl-framework";
```

不再推荐：

```ts
import "./i-locallization-module"
```
