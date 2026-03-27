# FL-Framework 项目接入与使用文档

> 更新时间：2026-03-27
> 适用对象：项目组、业务开发、接入同学

## 1. 这是什么

`fl-framework` 是一个与具体引擎解耦的 TypeScript 游戏框架。

它的目标是：

- 让业务逻辑尽量不直接耦合 Cocos / Unity / Godot
- 通过适配器接入不同引擎
- 项目侧始终保持统一导入方式

```ts
import { xxx } from "fl-framework";
```

项目侧不应该关心框架内部源码目录结构，也不应该依赖 `src/**` 这样的内部路径。

## 2. 项目侧应该怎么导入

推荐导入方式：

```ts
import { FLFrameworkLaunch, asset, ui, Entity, net, procedure, task } from "fl-framework";
```

也可以导入引擎适配器命名空间：

```ts
import { cocosAdapter } from "fl-framework";
```

或直接导入适配器导出的类型与启动函数：

```ts
import {
  bootstrapCocosFramework,
  CocosFrameworkDriver,
  CocosAssetHelper
} from "fl-framework";
```

## 3. 项目组能直接使用哪些能力

项目侧通常会直接使用这些模块：

- `FLFrameworkLaunch`：框架模块获取、统一更新、统一关闭
- `asset`：资源加载
- `ui`：UI 打开、关闭、分组、回收
- `Entity`：实体显示、隐藏、分组、回收
- `net`：网络通道、连接、RPC、消息处理
- `http`：HTTP 请求
- `fsm`：状态机
- `procedure`：流程系统
- `task`：任务与异步任务链
- `localization`：本地化文本
- `objectPool`：对象池
- `mvvm`：数据绑定

## 4. 推荐接入方式

无论接哪个引擎，建议项目启动层只做 4 件事：

1. 获取框架模块
2. 绑定引擎适配器 helper
3. 注册 UI / Entity 分组与配置
4. 把引擎生命周期接到 `FLFrameworkLaunch.update()` / `shutdown()`

## 5. Cocos 接入推荐方式

当前仓库默认主线是 Cocos。

最推荐的接入方式是使用：

- `bootstrapCocosFramework`
- `CocosFrameworkDriver`

核心文件：

- [cocos-framework-bootstrap.ts](/E:/project/cocos/workspace/godmud/fl-framework/adapter/cocos/bootstrap/cocos-framework-bootstrap.ts)

### 5.1 最小接入示例

```ts
import {
  CocosFrameworkDriver,
  bootstrapCocosFramework
} from "fl-framework";
```

需要准备的输入：

- `uiRoot`
- `entityRoot`
- `uiConfigs`
- `entityPrefabs`
- 可选的 `networkCodec`
- 可选的 `bundleResolver`
- 可选的 `assetAddressResolver`

### 5.2 推荐初始化顺序

1. 创建 UI 配置表
2. 创建实体预制体配置表
3. 调用 `bootstrapCocosFramework`
4. 在场景生命周期中驱动 `update`
5. 场景销毁时调用 `shutdown`

## 6. Unity / Godot 接入建议

Unity / Godot 当前已经有适配器结构，但工程级验证深度还不如 Cocos。

推荐思路：

1. 先接资源桥
2. 再接 UI 实例化桥
3. 再接 Entity 实例化桥
4. 最后接网络与项目流程

可以重点参考：

- [engine-bootstrap-templates.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/engine-bootstrap-templates.zh-CN.md)
- [build-profiles.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/build-profiles.zh-CN.md)

## 7. 统一资源语义

项目层建议统一只传：

- `bundleName`
- `assetName`

不要在业务层硬编码某个引擎特有的资源模型。

原因：

- Cocos 常见是 `bundle + prefabPath`
- Unity 可能映射到 Addressables key
- Godot 可能映射到 `res://` 路径或自定义资源键

这些差异应该由适配器层处理，而不是由业务层处理。

## 8. UI / Entity 使用建议

### 8.1 UI

建议项目侧维护一份稳定配置表：

- `UIID -> UIShowConfigRegistry`

建议至少约定：

- UI 资源名
- bundle 名
- 所属 UI 组
- UI 控制器组件类型

### 8.2 Entity

建议项目侧维护一份稳定配置表：

- `entityAssetName -> EntityPrefabRegistry`

建议至少约定：

- 实体资源名
- bundle 名
- prefab 路径
- 默认实体组

## 9. 网络使用建议

项目层建议把网络拆成三层：

1. 框架通道层
2. 协议编解码层
3. 业务消息分发层

当前框架已经提供：

- 通道生命周期管理
- 连接状态管理
- RPC 超时
- 心跳超时
- pending 请求关闭回收

项目层主要补：

- 消息协议定义
- 编解码器
- 消息注册
- 业务错误处理

## 10. HTTP 使用建议

当前设计原则是：

- HTTP 层负责请求与结果封装
- 错误应尽量交回业务层处理

如果项目侧需要统一处理错误，建议在业务层再包一层请求服务，而不是把所有业务判断塞回框架底层。

## 11. Procedure / FSM 使用建议

推荐方式：

- 用 `procedure` 管全局流程
- 用 `fsm` 管局部状态

例如：

- 登录流程
- 热更流程
- 角色状态
- 战斗状态

建议：

- 流程状态不要直接耦合具体引擎节点
- 引擎对象引用尽量从 helper / service 注入

## 12. Task / 异步任务链使用建议

适合场景：

- 分步初始化
- 资源预加载
- 串行加载任务
- 带进度的复合任务

推荐：

- 小任务保持职责单一
- 大流程用任务链组合
- 业务层自己决定失败是否中断后续流程

## 13. 本地化使用建议

当前支持：

- 本地文本表
- JSON 文本源
- 远程文本源
- 语言切换事件

推荐：

- 项目层只使用统一 key
- 不在业务逻辑里写死中文文本
- 启动时先恢复语言设置，再初始化主 UI

## 14. 项目接入约束

### 14.1 必须保持单入口导入

正确：

```ts
import { ui, net, asset } from "fl-framework";
```

不推荐：

```ts
import { UIModule } from "fl-framework/src/ui/ui-module";
```

### 14.2 不要把引擎对象直接塞进框架核心层

引擎对象应通过：

- helper
- adapter
- bridge
- bootstrap 参数

进行接入。

### 14.3 业务层要维护自己的配置表

包括但不限于：

- UI 配置表
- Entity 配置表
- 网络消息表
- 本地化文本源

## 15. 常用命令

项目开发或框架联调时，最常用的是：

```bash
npm run build-script:cocos
```

如果需要其他 profile：

```bash
npm run build-script:core
npm run build-script:unity
npm run build-script:godot
npm run build-script:all
```

## 16. 推荐阅读顺序

给项目组推荐：

1. [project-usage-guide.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/project-usage-guide.zh-CN.md)
2. [engine-bootstrap-templates.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/engine-bootstrap-templates.zh-CN.md)
3. [build-profiles.zh-CN.md](/E:/project/cocos/workspace/godmud/fl-framework/docs/build-profiles.zh-CN.md)
4. `docs/api`

## 17. 项目组最应该记住的一句话

项目层只应该依赖框架公开 API 和引擎适配器，不应该依赖框架内部源码路径。
